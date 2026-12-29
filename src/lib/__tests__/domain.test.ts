import { describe, it, expect } from "vitest";
import { calculateOrderPricing, formatInr } from "../pricing";
import { computeNextWeeklyStreak, toIstDateKey, getIstWeekIndex } from "../time";
import {
  signQrPass,
  verifyQrPass,
  verifyRazorpayWebhookSignature,
  hmacSha256Hex,
  generateRegistrationCode,
  maskEmail,
} from "../crypto";

describe("Pricing & GST Engine", () => {
  it("charges ₹0 platform fee and ₹0 GST on free run-club RSVPs", () => {
    const res = calculateOrderPricing({
      unitPricePaise: 0,
      quantity: 2,
    });
    expect(res.totalPaise).toBe(0);
    expect(res.platformFeePaise).toBe(0);
    expect(res.gstPaise).toBe(0);
    expect(formatInr(res.totalPaise)).toBe("Free");
  });

  it("applies early-bird price before deadline and regular price after deadline", () => {
    const deadline = new Date("2027-01-15T18:29:59Z"); // 23:59:59 IST
    const before = calculateOrderPricing({
      unitPricePaise: 89900,
      earlyBirdPricePaise: 69900,
      earlyBirdEndsAt: deadline,
      quantity: 1,
      now: new Date("2027-01-10T00:00:00Z"),
    });
    expect(before.isEarlyBirdActive).toBe(true);
    expect(before.subtotalPaise).toBe(69900);

    const after = calculateOrderPricing({
      unitPricePaise: 89900,
      earlyBirdPricePaise: 69900,
      earlyBirdEndsAt: deadline,
      quantity: 1,
      now: new Date("2027-01-16T00:00:00Z"),
    });
    expect(after.isEarlyBirdActive).toBe(false);
    expect(after.subtotalPaise).toBe(89900);
  });

  it("calculates 2% platform fee + 18% GST on platform fee with add-ons and percent coupon", () => {
    const res = calculateOrderPricing({
      unitPricePaise: 100000, // ₹1,000
      quantity: 2, // ₹2,000
      addonsTotalPaise: 50000, // ₹500 T-shirt/shuttle
      coupon: { discountType: "percent", value: 20 }, // -₹500 -> ₹2,000 base
      platformFeeBps: 200, // 2% of ₹2,000 = ₹40 (4000 paise)
      gstBps: 1800, // 18% of ₹40 = ₹7.20 (720 paise)
    });
    expect(res.subtotalPaise).toBe(200000);
    expect(res.addonsPaise).toBe(50000);
    expect(res.discountPaise).toBe(50000);
    expect(res.platformFeePaise).toBe(4000);
    expect(res.gstPaise).toBe(720);
    expect(res.totalPaise).toBe(204720);
    expect(formatInr(res.totalPaise)).toBe("₹2,047.20");
  });

  it("zeros out fees when a 100% sponsor/college voucher is applied", () => {
    const res = calculateOrderPricing({
      unitPricePaise: 69900,
      quantity: 1,
      coupon: { discountType: "percent", value: 100 },
    });
    expect(res.totalPaise).toBe(0);
    expect(res.platformFeePaise).toBe(0);
  });
});

describe("IST Timezone & Weekly Club Streaks", () => {
  it("handles UTC midnight vs IST (+05:30) date boundaries accurately", () => {
    // 2027-01-03T19:00:00Z is 2027-01-04 00:30 IST (Monday morning in Dehradun!)
    const date = new Date("2027-01-03T19:00:00Z");
    expect(toIstDateKey(date)).toBe("2027-01-04");
  });

  it("increments weekly streak across consecutive Sundays in IST and resets after a missed week", () => {
    const sun1 = new Date("2027-01-03T00:30:00Z"); // Sun Jan 3, 6:00 AM IST
    const sun2 = new Date("2027-01-10T00:30:00Z"); // Sun Jan 10, 6:00 AM IST
    const sun4 = new Date("2027-01-24T00:30:00Z"); // Missed Jan 17

    expect(getIstWeekIndex(sun2) - getIstWeekIndex(sun1)).toBe(1);

    const s1 = computeNextWeeklyStreak({
      lastAttendedAt: null,
      currentStreak: 0,
      longestStreak: 0,
      attendedAt: sun1,
    });
    expect(s1).toEqual({ currentStreak: 1, longestStreak: 1 });

    const s2 = computeNextWeeklyStreak({
      lastAttendedAt: sun1,
      currentStreak: s1.currentStreak,
      longestStreak: s1.longestStreak,
      attendedAt: sun2,
    });
    expect(s2).toEqual({ currentStreak: 2, longestStreak: 2 });

    // Duplicate same-week check-in stays idempotent
    const sameWeek = computeNextWeeklyStreak({
      lastAttendedAt: sun2,
      currentStreak: s2.currentStreak,
      longestStreak: s2.longestStreak,
      attendedAt: sun2,
    });
    expect(sameWeek).toEqual({ currentStreak: 2, longestStreak: 2 });

    // Missed a week -> resets currentStreak to 1 while keeping longestStreak = 2
    const s4 = computeNextWeeklyStreak({
      lastAttendedAt: sun2,
      currentStreak: s2.currentStreak,
      longestStreak: s2.longestStreak,
      attendedAt: sun4,
    });
    expect(s4).toEqual({ currentStreak: 1, longestStreak: 2 });
  });
});

describe("Web Crypto QR Signing, Razorpay Webhooks & PII Masking", () => {
  it("signs and verifies offline QR pass HMACs and rejects tampered payloads", async () => {
    const secret = "test-qr-secret-key-dehradun";
    const payload = {
      registrationCode: "SL-7HW4P2",
      eventId: "evt-1",
      categoryId: "cat-10k",
    };
    const sig = await signQrPass(secret, payload);
    expect(await verifyQrPass(secret, payload, sig)).toBe(true);
    expect(
      await verifyQrPass(secret, { ...payload, categoryId: "cat-21k" }, sig)
    ).toBe(false);
  });

  it("verifies Razorpay HMAC-SHA256 webhook signatures", async () => {
    const rawBody = JSON.stringify({ event: "payment.captured", payload: { id: "pay_123" } });
    const secret = "rzp_webhook_secret_test";
    const validSig = await hmacSha256Hex(secret, rawBody);

    expect(await verifyRazorpayWebhookSignature(rawBody, validSig, secret)).toBe(true);
    expect(await verifyRazorpayWebhookSignature(rawBody, "invalid_sig", secret)).toBe(false);
  });

  it("generates unambiguous registration codes and masks emails safely", () => {
    const code = generateRegistrationCode("SL");
    expect(code).toMatch(/^SL-[2-9A-HJ-NP-Z]{6}$/);
    expect(maskEmail("rohit.sharma@gmail.com")).toBe("r***a@gmail.com");
    expect(maskEmail("ab@doon.in")).toBe("a***@doon.in");
  });
});
