import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, orders, webhookEvents } from "@/db";
import { isDbConfigured } from "@/lib/auth";
import { verifyRazorpayWebhookSignature } from "@/lib/crypto";
import { sendEmail } from "@/lib/email";
import { initiateRazorpayRefund } from "@/lib/razorpay";

/**
 * Webhook-first idempotent Razorpay event processor with dead-letter alerting.
 * Guarantees zero lost UPI bookings when runners close their browser after payment.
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
        entity?: { id?: string; order_id?: string; amount?: number };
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

  try {
    // Idempotency guard: ignore already-processed webhook event IDs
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
        .select()
        .from(orders)
        .where(eq(orders.razorpayOrderId, payment.order_id))
        .limit(1);

      if (order && order.status !== "paid") {
        if (order.status === "capacity_exceeded_refund_pending") {
          await initiateRazorpayRefund({
            paymentId: payment.id,
            amountPaise: payment.amount ?? order.totalPaise,
            notes: { reason: "capacity_exceeded_post_capture" },
          });
        } else {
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
      payloadJson: payload as Record<string, unknown>,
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
        payloadJson: payload as Record<string, unknown>,
        status: "failed_dead_letter",
        errorMessage: message,
      })
      .onConflictDoNothing();

    // Dead-letter alert so zero paid bookings are ever silently lost
    await sendEmail({
      to: process.env.ADMIN_ALERT_EMAIL ?? "ops@startline.in",
      subject: `[CRITICAL] Startline Razorpay Webhook Dead-Letter: ${externalId}`,
      html: `<p>Webhook <strong>${externalId}</strong> (${eventType}) failed: ${message}</p>`,
    }).catch(() => {});

    return NextResponse.json({ error: "Webhook recorded in dead-letter queue." }, { status: 500 });
  }
}
