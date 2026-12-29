import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, sql } from "drizzle-orm";
import { checkoutHolds, eventCategories, getDb, orders } from "@/db";
import { isDbConfigured } from "@/lib/auth";
import { getEventBySlug } from "@/lib/catalog";
import { generateRegistrationCode, signQrPass } from "@/lib/crypto";
import { calculateOrderPricing } from "@/lib/pricing";
import { createRazorpayOrder } from "@/lib/razorpay";
import { verifyTurnstileToken } from "@/lib/turnstile";

const HoldRequestSchema = z.object({
  eventSlug: z.string().min(1),
  categoryId: z.string().min(1),
  quantity: z.number().int().min(1).max(10),
  addonsTotalPaise: z.number().int().min(0).default(0),
  couponCode: z.string().trim().max(40).optional(),
  buyerEmail: z.string().trim().email().transform((v) => v.toLowerCase()),
  buyerPhone: z.string().trim().min(10).max(15),
  participants: z
    .array(
      z.object({
        name: z.string().trim().min(2),
        tshirtSize: z.string().optional(),
        emergencyContact: z.string().optional(),
      })
    )
    .min(1),
  waiverAccepted: z.literal(true),
  turnstileToken: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = HoldRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid checkout request." },
        { status: 400 }
      );
    }

    const {
      eventSlug,
      categoryId,
      quantity,
      addonsTotalPaise,
      couponCode,
      buyerEmail,
      buyerPhone,
      turnstileToken,
    } = parsed.data;

    const ip =
      request.headers.get("cf-connecting-ip") ??
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      undefined;
    const turnstile = await verifyTurnstileToken(turnstileToken, ip);
    if (!turnstile.success) {
      return NextResponse.json({ error: turnstile.error }, { status: 403 });
    }

    const catalogEvent = getEventBySlug(eventSlug);
    const catalogCat = catalogEvent?.categories.find((c) => c.id === categoryId);

    // Demo/coupon support (e.g. DOON10 = 10% off, UPES100 = 100% off)
    const demoCoupon =
      couponCode?.toUpperCase() === "DOON10"
        ? { discountType: "percent" as const, value: 10 }
        : couponCode?.toUpperCase() === "UPES100"
          ? { discountType: "percent" as const, value: 100 }
          : null;

    if (!isDbConfigured()) {
      if (!catalogEvent || !catalogCat) {
        return NextResponse.json({ error: "Event or category not found." }, { status: 404 });
      }
      const remaining = catalogCat.capacity - catalogCat.confirmedCount;
      if (remaining < quantity) {
        return NextResponse.json(
          { error: `Only ${remaining} slot(s) remaining. Join the waitlist instead.` },
          { status: 409 }
        );
      }

      const pricing = calculateOrderPricing({
        unitPricePaise: catalogCat.pricePaise,
        earlyBirdPricePaise: catalogCat.earlyBirdPricePaise,
        earlyBirdEndsAt: catalogCat.earlyBirdEndsAt ? new Date(catalogCat.earlyBirdEndsAt) : null,
        quantity,
        addonsTotalPaise,
        coupon: demoCoupon,
      });

      const holdExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
      const orderNumber = generateRegistrationCode("ORD");
      const registrationCode = generateRegistrationCode("SL");
      const qrSecret = process.env.QR_HMAC_SECRET ?? "dev-startline-qr-secret";
      const qrHmac = await signQrPass(qrSecret, {
        registrationCode,
        eventId: catalogEvent.id,
        categoryId: catalogCat.id,
      });

      if (pricing.totalPaise === 0) {
        return NextResponse.json({
          ok: true,
          mode: "instant_free_rsvp",
          orderNumber,
          registrationCode,
          qrHmac,
          pricing,
        });
      }

      const rzpOrder = await createRazorpayOrder({
        amountPaise: pricing.totalPaise,
        receipt: orderNumber,
        notes: { eventSlug, categoryId, buyerEmail },
      });

      return NextResponse.json({
        ok: true,
        mode: "razorpay_checkout",
        orderNumber,
        registrationCode,
        qrHmac,
        holdExpiresAt: holdExpiresAt.toISOString(),
        razorpayOrderId: rzpOrder.id,
        razorpayKeyId: process.env.RAZORPAY_KEY_ID ?? "rzp_test_demo",
        pricing,
      });
    }

    // Production PostgreSQL atomic slot lock via conditional UPDATE
    const db = getDb();
    const locked = await db
      .update(eventCategories)
      .set({
        reservedCount: sql`${eventCategories.reservedCount} + ${quantity}`,
      })
      .where(
        and(
          eq(eventCategories.id, categoryId),
          eq(eventCategories.isArchived, false),
          sql`(${eventCategories.confirmedCount} + ${eventCategories.reservedCount} + ${quantity}) <= ${eventCategories.capacity}`
        )
      )
      .returning();

    if (locked.length === 0) {
      return NextResponse.json(
        { error: "Not enough slots available. Please join the waitlist." },
        { status: 409 }
      );
    }

    const cat = locked[0];
    const pricing = calculateOrderPricing({
      unitPricePaise: cat.pricePaise,
      earlyBirdPricePaise: cat.earlyBirdPricePaise,
      earlyBirdEndsAt: cat.earlyBirdEndsAt,
      quantity,
      addonsTotalPaise,
      coupon: demoCoupon,
    });

    const holdExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
    const [hold] = await db
      .insert(checkoutHolds)
      .values({
        eventId: cat.eventId,
        categoryId: cat.id,
        quantity,
        unitPricePaise: pricing.effectiveUnitPricePaise,
        addonsTotalPaise: pricing.addonsPaise,
        expiresAt: holdExpiresAt,
      })
      .returning();

    const orderNumber = generateRegistrationCode("ORD");
    const rzpOrder =
      pricing.totalPaise > 0
        ? await createRazorpayOrder({
            amountPaise: pricing.totalPaise,
            receipt: orderNumber,
            notes: { holdId: hold.id, buyerEmail },
          })
        : null;

    await db.insert(orders).values({
      orderNumber,
      eventId: cat.eventId,
      holdId: hold.id,
      buyerEmail,
      buyerPhone,
      subtotalPaise: pricing.subtotalPaise,
      addonsPaise: pricing.addonsPaise,
      discountPaise: pricing.discountPaise,
      platformFeePaise: pricing.platformFeePaise,
      gstPaise: pricing.gstPaise,
      totalPaise: pricing.totalPaise,
      status: pricing.totalPaise === 0 ? "paid" : "pending",
      razorpayOrderId: rzpOrder?.id ?? null,
      paidAt: pricing.totalPaise === 0 ? new Date() : null,
    });

    return NextResponse.json({
      ok: true,
      mode: pricing.totalPaise === 0 ? "instant_free_rsvp" : "razorpay_checkout",
      holdId: hold.id,
      orderNumber,
      holdExpiresAt: holdExpiresAt.toISOString(),
      razorpayOrderId: rzpOrder?.id,
      razorpayKeyId: process.env.RAZORPAY_KEY_ID ?? "rzp_test_demo",
      pricing,
    });
  } catch (err) {
    console.error("Checkout hold error:", err);
    return NextResponse.json(
      { error: "Unable to reserve slots right now. Please try again." },
      { status: 500 }
    );
  }
}
