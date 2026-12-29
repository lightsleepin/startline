import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, orders, webhookEvents } from "@/db";
import { isDbConfigured } from "@/lib/auth";
import { sha256Hex, verifyRazorpayWebhookSignature } from "@/lib/crypto";
import { sendEmail } from "@/lib/email";
import { initiateRazorpayRefund } from "@/lib/razorpay";
import { orderMachine } from "@/lib/state-machines";

/**
 * Webhook-first idempotent Razorpay event processor with dead-letter alerting.
 * Minimizes Neon wire bytes by storing compact ~150 B audit summaries instead of raw 2–5 KB payloads.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET ?? "";

  const isValid = await verifyRazorpayWebhookSignature(rawBody, signature, webhookSecret);
  if (!isValid) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  let payload: {
    event?: string;
    payload?: {
      payment?: {
        entity?: { id?: string; order_id?: string; amount?: number; currency?: string };
      };
    };
  };

  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Malformed JSON." }, { status: 400 });
  }

  const eventType = payload.event ?? "unknown";
  const payment = payload.payload?.payment?.entity;
  const externalId =
    request.headers.get("x-razorpay-event-id") ?? `${eventType}:${payment?.id ?? Date.now()}`;

  if (!isDbConfigured()) {
    return NextResponse.json({ ok: true, eventType, externalId });
  }

  const db = getDb();
  const payloadSha256 = await sha256Hex(rawBody);
  const compactSummary = {
    event: eventType,
    paymentId: payment?.id ?? null,
    orderId: payment?.order_id ?? null,
    amountPaise: payment?.amount ?? null,
    payloadSha256,
  };

  try {
    const existing = await db
      .select({ id: webhookEvents.id })
      .from(webhookEvents)
      .where(eq(webhookEvents.externalId, externalId))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json({ ok: true, duplicate: true });
    }

    if (eventType === "payment.captured" && payment?.order_id && payment?.id) {
      const [order] = await db
        .select({
          id: orders.id,
          status: orders.status,
          totalPaise: orders.totalPaise,
        })
        .from(orders)
        .where(eq(orders.razorpayOrderId, payment.order_id))
        .limit(1);

      if (order && order.status !== "paid") {
        if (payment.currency && payment.currency.toUpperCase() !== "INR") {
          throw new Error(`Currency mismatch: expected INR, got ${payment.currency}`);
        }
        if (payment.amount !== order.totalPaise) {
          throw new Error(
            `Amount mismatch for order ${order.id}: expected ${order.totalPaise} paise, captured ${payment.amount ?? "null"} paise`
          );
        }

        if (order.status === "capacity_exceeded_refund_pending") {
          orderMachine.assertTransition(order.status, "refunded");
          await initiateRazorpayRefund({
            paymentId: payment.id,
            amountPaise: payment.amount,
            notes: { reason: "capacity_exceeded_post_capture" },
          });
          await db
            .update(orders)
            .set({
              status: "refunded",
              razorpayPaymentId: payment.id,
            })
            .where(eq(orders.id, order.id));
        } else {
          orderMachine.assertTransition(order.status, "paid");
          await db
            .update(orders)
            .set({
              status: "paid",
              razorpayPaymentId: payment.id,
              paidAt: new Date(),
            })
            .where(eq(orders.id, order.id));
        }
      }
    }

    await db.insert(webhookEvents).values({
      provider: "razorpay",
      externalId,
      eventType,
      payloadJson: compactSummary,
      status: "processed",
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown webhook processing failure";
    await db
      .insert(webhookEvents)
      .values({
        provider: "razorpay",
        externalId,
        eventType,
        payloadJson: compactSummary,
        status: "failed_dead_letter",
        errorMessage: message,
      })
      .onConflictDoNothing();

    await sendEmail({
      to: process.env.ADMIN_ALERT_EMAIL ?? "ops@startline.in",
      subject: `[CRITICAL] Startline Razorpay Webhook Dead-Letter: ${externalId}`,
      html: `<p>Webhook <strong>${externalId}</strong> (${eventType}) failed: ${message}</p>`,
    }).catch(() => {});

    return NextResponse.json({ error: "Webhook recorded in dead-letter queue." }, { status: 500 });
  }
}
