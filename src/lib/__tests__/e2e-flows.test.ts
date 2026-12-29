import { describe, it, expect, vi, beforeEach } from "vitest";

const cookieJar = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = cookieJar.get(name);
      return value ? { name, value } : undefined;
    },
    set: (name: string, value: string) => {
      cookieJar.set(name, value);
    },
    delete: (name: string) => {
      cookieJar.delete(name);
    },
  }),
}));

import { POST as requestOtp } from "@/app/api/auth/otp/request/route";
import { POST as verifyOtp } from "@/app/api/auth/otp/verify/route";
import { POST as checkoutHold } from "@/app/api/checkout/hold/route";
import { GET as runnerLookup } from "@/app/api/runner/lookup/route";
import { POST as runnerTransfer } from "@/app/api/runner/transfer/route";
import { POST as expoSync } from "@/app/api/expo/[eventId]/sync/route";
import { POST as adminCities } from "@/app/api/admin/cities/route";
import { POST as privacyDelete } from "@/app/api/privacy/delete/route";
import {
  asyncActionReducer,
  initialAsyncActionState,
  erasureFlowReducer,
  initialErasureFlowState,
} from "../state-machines";

describe("End-to-End API Flow Integration Tests", () => {
  beforeEach(() => {
    cookieJar.clear();
  });

  it("executes full Passwordless OTP Auth lifecycle (request -> reject wrong code -> verify -> block replay)", async () => {
    const email = `e2e.runner.${Date.now()}@doon.in`;

    const req1 = new Request("https://startline.in/api/auth/otp/request", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "203.0.113.10" },
      body: JSON.stringify({ email, purpose: "login" }),
    });
    const res1 = await requestOtp(req1);
    expect(res1.status).toBe(200);
    const body1 = (await res1.json()) as { ok: boolean; devPreviewCode?: string };
    expect(body1.ok).toBe(true);
    expect(body1.devPreviewCode).toMatch(/^\d{6}$/);

    // Wrong OTP must fail with 401
    const wrongCode = body1.devPreviewCode === "000000" ? "111111" : "000000";
    const reqWrong = new Request("https://startline.in/api/auth/otp/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, code: wrongCode, role: "runner", purpose: "login" }),
    });
    const resWrong = await verifyOtp(reqWrong);
    expect(resWrong.status).toBe(401);

    // Valid OTP succeeds and sets session cookie
    const reqOk = new Request("https://startline.in/api/auth/otp/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        code: body1.devPreviewCode,
        role: "runner",
        name: "Aarav Negi",
        purpose: "login",
      }),
    });
    const resOk = await verifyOtp(reqOk);
    expect(resOk.status).toBe(200);
    const bodyOk = (await resOk.json()) as { ok: boolean; user: { email: string; role: string } };
    expect(bodyOk.ok).toBe(true);
    expect(bodyOk.user.email).toBe(email);
    expect(cookieJar.size).toBeGreaterThan(0);

    // Replaying the consumed OTP must fail with 401
    const reqReplay = new Request("https://startline.in/api/auth/otp/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        code: body1.devPreviewCode,
        role: "runner",
        purpose: "login",
      }),
    });
    const resReplay = await verifyOtp(reqReplay);
    expect(resReplay.status).toBe(401);
  });

  it("executes Event Checkout Hold E2E with server-side pricing and waiver enforcement", async () => {
    // Missing waiver acceptance must fail with 400
    const badReq = new Request("https://startline.in/api/checkout/hold", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventSlug: "dehradun-foothills-half-marathon",
        categoryId: "cat-21k",
        quantity: 1,
        buyerEmail: "aarav@doon.in",
        buyerPhone: "9876543210",
        participants: [{ name: "Aarav Negi", tshirtSize: "M" }],
        waiverAccepted: false,
      }),
    });
    const badRes = await checkoutHold(badReq);
    expect(badRes.status).toBe(400);

    // Valid free RSVP checkout succeeds and issues registrationCode + orderNumber
    const goodReq = new Request("https://startline.in/api/checkout/hold", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventSlug: "rajpur-road-coffee-run",
        categoryId: "cat-coffee-5k",
        quantity: 1,
        addonIds: [],
        buyerEmail: "aarav@doon.in",
        buyerPhone: "9876543210",
        participants: [{ name: "Aarav Negi", tshirtSize: "M", emergencyContact: "Rohan 9876500000" }],
        waiverAccepted: true,
      }),
    });
    const goodRes = await checkoutHold(goodReq);
    expect(goodRes.status).toBe(200);
    const body = (await goodRes.json()) as {
      ok: boolean;
      orderNumber: string;
      registrationCode: string;
      pricing: { totalPaise: number };
    };
    expect(body.ok).toBe(true);
    expect(body.orderNumber).toMatch(/^ORD-/);
    expect(body.registrationCode).toMatch(/^SL-/);
    expect(body.pricing.totalPaise).toBe(0);
  });

  it("executes Runner Hub masked lookup -> BIB transfer flow E2E", async () => {
    const lookupReq = new Request("https://startline.in/api/runner/lookup?code=SL-7HW4P2", {
      method: "GET",
      headers: { "x-forwarded-for": "203.0.113.11" },
    });
    const lookupRes = await runnerLookup(lookupReq);
    expect(lookupRes.status).toBe(200);
    const lookupBody = (await lookupRes.json()) as {
      found: boolean;
      registrationCode: string;
      maskedEmail: string;
    };
    expect(lookupBody.found).toBe(true);
    expect(lookupBody.maskedEmail).toContain("***");
    expect(lookupBody.maskedEmail).not.toBe("aarav.negi@doon.in");

    const transferReq = new Request("https://startline.in/api/runner/transfer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        registrationCode: lookupBody.registrationCode,
        transferType: "bib_transfer",
        newParticipantName: "Meera Rawat",
        newParticipantEmail: "meera@doon.in",
      }),
    });
    const transferRes = await runnerTransfer(transferReq);
    expect(transferRes.status).toBe(200);
    const transferBody = (await transferRes.json()) as {
      ok: boolean;
      newRegistrationCode: string;
    };
    expect(transferBody.ok).toBe(true);
    expect(transferBody.newRegistrationCode).toMatch(/^SL-/);
    expect(transferBody.newRegistrationCode).not.toBe("SL-7HW4P2");
  });

  it("executes Offline Expo Check-In Sync, Admin City Toggle, and Privacy DPDPA Erasure E2E", async () => {
    const syncReq = new Request("https://startline.in/api/expo/dev-foothills-half/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        volunteerName: "Expo Desk Volunteer",
        scans: [
          { registrationCode: "SL-7HW4P2", scannedAtIso: new Date().toISOString() },
          { registrationCode: "SL-9KM2Q4", scannedAtIso: new Date().toISOString() },
        ],
      }),
    });
    const syncRes = await expoSync(syncReq, {
      params: Promise.resolve({ eventId: "dev-foothills-half" }),
    });
    expect(syncRes.status).toBe(200);
    const syncBody = (await syncRes.json()) as { ok: boolean; synced: number };
    expect(syncBody.ok).toBe(true);
    expect(syncBody.synced).toBe(2);

    const cityReq = new Request("https://startline.in/api/admin/cities", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug: "mussoorie", isActive: true }),
    });
    const cityRes = await adminCities(cityReq);
    expect(cityRes.status).toBe(200);

    const eraseRes = await privacyDelete();
    expect(eraseRes.status).toBe(200);
    const eraseBody = (await eraseRes.json()) as { ok: boolean; message: string };
    expect(eraseBody.ok).toBe(true);
    expect(eraseBody.message).toMatch(/GST/i);
  });

  it("enforces two-step erasureFlowReducer and asyncActionReducer concurrency guards", () => {
    // Cannot erase directly from idle without confirming first
    const skipped = erasureFlowReducer(initialErasureFlowState, { type: "CONFIRM_ERASE" });
    expect(skipped.phase).toBe("idle");

    let erasure = erasureFlowReducer(initialErasureFlowState, { type: "REQUEST_CONFIRM" });
    expect(erasure.phase).toBe("confirming");
    erasure = erasureFlowReducer(erasure, { type: "CONFIRM_ERASE" });
    expect(erasure.phase).toBe("submitting");
    erasure = erasureFlowReducer(erasure, {
      type: "ERASE_SUCCEEDED",
      message: "Anonymized.",
    });
    expect(erasure.phase).toBe("succeeded");

    // Duplicate SUBMIT while already submitting is ignored
    let action = asyncActionReducer(initialAsyncActionState<string>(), {
      type: "SUBMIT",
      pendingKey: "mussoorie",
    });
    action = asyncActionReducer(action, { type: "SUBMIT", pendingKey: "rishikesh" });
    expect(action.phase === "submitting" && action.pendingKey).toBe("mussoorie");
    action = asyncActionReducer(action, { type: "SUCCEED", data: "Updated mussoorie" });
    expect(action.phase).toBe("succeeded");
  });
});
