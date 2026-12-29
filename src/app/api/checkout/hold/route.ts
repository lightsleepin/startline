import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, inArray, sql } from "drizzle-orm";
import { checkoutHolds, coupons, eventAddons, eventCategories, events, getDb, orders } from "@/db";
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
  addonIds: z.array(z.string().min(1)).max(20).default([]),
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
      addonIds,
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

    if (!isDbConfigured()) {
      if (process.env.NODE_ENV === "production") {
        return NextResponse.json({ error: "Database not configured." }, { status: 503 });
      }
      const catalogEvent = getEventBySlug(eventSlug);
      const catalogCat = catalogEvent?.categories.find((c) => c.id === categoryId);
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

      // Compute add-ons strictly server-side from catalog
      const uniqueAddonIds = new Set(addonIds);
      const serverAddonsPaise = catalogEvent.addons
        .filter((a) => uniqueAddonIds.has(a.id))
        .reduce((sum, a) => sum + a.pricePaise, 0);

      // Demo coupons allowed strictly in non-production dev mode
      const devCoupon =
        couponCode?.toUpperCase() === "DOON10"
          ? { discountType: "percent" as const, value: 10 }
          : couponCode?.toUpperCase() === "UPES100"
            ? { discountType: "percent" as const, value: 100 }
            : null;

      const pricing = calculateOrderPricing({
        unitPricePaise: catalogCat.pricePaise,
        earlyBirdPricePaise: catalogCat.earlyBirdPricePaise,
        earlyBirdEndsAt: catalogCat.earlyBirdEndsAt ? new Date(catalogCat.earlyBirdEndsAt) : null,
        quantity,
        addonsTotalPaise: serverAddonsPaise,
        coupon: devCoupon,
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

    // Production PostgreSQL: verify event is published & open before locking capacity
    const db = getDb();
    const [eventRow] = await db
      .select({
        id: events.id,
        status: events.status,
        registrationClosesAt: events.registrationClosesAt,
      })
      .from(events)
      .where(eq(events.slug, eventSlug))
      .limit(1);

    if (!eventRow || eventRow.status !== "published") {
      return NextResponse.json(
        { error: "This event is not open for registration." },
        { status: 403 }
      );
    }
    if (eventRow.registrationClosesAt.getTime() <= Date.now()) {
      return NextResponse.json(
        { error: "Registration for this event has closed." },
        { status: 409 }
      );
    }

    const locked = await db
      .update(eventCategories)
      .set({
        reservedCount: sql`${eventCategories.reservedCount} + ${quantity}`,
      })
      .where(
        and(
          eq(eventCategories.id, categoryId),
          eq(eventCategories.eventId, eventRow.id),
          eq(eventCategories.isArchived, false),
          sql`(${eventCategories.confirmedCount} + ${eventCategories.reservedCount} + ${quantity}) <= ${eventCategories.capacity}`
        )
      )
      .returning({
        id: eventCategories.id,
        eventId: eventCategories.eventId,
        pricePaise: eventCategories.pricePaise,
        earlyBirdPricePaise: eventCategories.earlyBirdPricePaise,
        earlyBirdEndsAt: eventCategories.earlyBirdEndsAt,
      });

    if (locked.length === 0) {
      return NextResponse.json(
        { error: "Not enough slots available. Please join the waitlist." },
        { status: 409 }
      );
    }

    const cat = locked[0];

    // Server-side add-on price lookup from DB (never trust client-supplied totals)
    let serverAddonsPaise = 0;
    if (addonIds.length > 0) {
      const dbAddons = await db
        .select({ pricePaise: eventAddons.pricePaise })
        .from(eventAddons)
        .where(
          and(
            eq(eventAddons.eventId, cat.eventId),
            eq(eventAddons.isActive, true),
            inArray(eventAddons.id, addonIds)
          )
        );
      serverAddonsPaise = dbAddons.reduce((sum, a) => sum + a.pricePaise, 0);
    }

    // Atomic coupon redemption (prevents concurrent/sequential single-use voucher replay)
    let validCoupon: { id: string; discountType: "percent" | "flat_paise"; value: number } | null =
      null;
    if (couponCode) {
      const [redeemed] = await db
        .update(coupons)
        .set({ usedCount: sql`${coupons.usedCount} + 1` })
        .where(
          and(
            eq(coupons.eventId, cat.eventId),
            eq(coupons.code, couponCode.toUpperCase()),
            eq(coupons.isActive, true),
            sql`${coupons.usedCount} < ${coupons.maxUses}`,
            sql`(${coupons.validUntil} IS NULL OR ${coupons.validUntil} > NOW())`
          )
        )
        .returning({
          id: coupons.id,
          discountType: coupons.discountType,
          value: coupons.value,
        });

      if (redeemed) {
        validCoupon = {
          id: redeemed.id,
          discountType: redeemed.discountType,
          value: redeemed.value,
        };
      }
    }

    const pricing = calculateOrderPricing({
      unitPricePaise: cat.pricePaise,
      earlyBirdPricePaise: cat.earlyBirdPricePaise,
      earlyBirdEndsAt: cat.earlyBirdEndsAt,
      quantity,
      addonsTotalPaise: serverAddonsPaise,
      coupon: validCoupon,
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
        couponId: validCoupon?.id ?? null,
        expiresAt: holdExpiresAt,
      })
      .returning({ id: checkoutHolds.id });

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
