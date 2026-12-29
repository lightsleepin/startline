import { describe, it, expect, beforeEach } from "vitest";
import { checkRateLimit, resetRateLimitBuckets } from "../turnstile";
import { parseParticipantCsv, generateVoucherBatch } from "../csv";
import { canOrganizerPublishEvent } from "../auth";

describe("Milestone 2: Rate Limiting, KYC Gate, Townscript CSV & Vouchers", () => {
  beforeEach(() => {
    resetRateLimitBuckets();
  });

  it("enforces max 3 OTP requests per 15-minute window and resets cleanly", async () => {
    const start = 1_700_000_000_000;
    expect((await checkRateLimit({ key: "otp:test", limit: 3, windowMs: 900_000, now: start })).allowed).toBe(true);
    expect((await checkRateLimit({ key: "otp:test", limit: 3, windowMs: 900_000, now: start + 1000 })).allowed).toBe(true);
    expect((await checkRateLimit({ key: "otp:test", limit: 3, windowMs: 900_000, now: start + 2000 })).allowed).toBe(true);
    expect((await checkRateLimit({ key: "otp:test", limit: 3, windowMs: 900_000, now: start + 3000 })).allowed).toBe(false);
    // After window expires, allowed again
    expect((await checkRateLimit({ key: "otp:test", limit: 3, windowMs: 900_000, now: start + 900_001 })).allowed).toBe(true);
  });

  it("blocks paid events for unverified organizers while allowing free run clubs", () => {
    expect(canOrganizerPublishEvent({ kycStatus: "unverified", hasPaidCategory: false }).allowed).toBe(true);
    expect(canOrganizerPublishEvent({ kycStatus: "unverified", hasPaidCategory: true }).allowed).toBe(false);
    expect(canOrganizerPublishEvent({ kycStatus: "pending", hasPaidCategory: true }).allowed).toBe(false);
    expect(canOrganizerPublishEvent({ kycStatus: "verified", hasPaidCategory: true }).allowed).toBe(true);
    expect(canOrganizerPublishEvent({ kycStatus: "suspended", hasPaidCategory: false }).allowed).toBe(false);
  });

  it("parses Townscript attendee CSV exports including quoted commas and invalid rows", () => {
    const csv = [
      'Attendee Name,Email Id,Phone Number,Ticket Name,T-Shirt Size',
      '"Negi, Aarav",AARAV@DOON.IN,9876543210,10K Timed Run,M',
      'Bad Row,not-an-email,9999999999,5K Fun Run,L',
      'Meera Rawat,meera@doon.in,9876543211,21K Half Marathon,S',
    ].join("\r\n");

    const parsed = parseParticipantCsv(csv);
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.errors).toHaveLength(1);
    expect(parsed.rows[0].name).toBe("Negi, Aarav");
    expect(parsed.rows[0].email).toBe("aarav@doon.in");
    expect(parsed.rows[1].categoryName).toBe("21K Half Marathon");
  });

  it("generates unique single-use sponsor/college voucher batches", () => {
    const codes = generateVoucherBatch({ prefix: "upes 2027", count: 50 });
    expect(codes).toHaveLength(50);
    expect(new Set(codes).size).toBe(50);
    expect(codes[0]).toMatch(/^UPES2027-[2-9A-HJ-NP-Z]{6}$/);
  });
});
