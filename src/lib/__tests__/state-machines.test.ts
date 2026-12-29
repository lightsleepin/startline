import { describe, it, expect } from "vitest";
import {
  InvalidStateTransitionError,
  orderMachine,
  checkoutHoldMachine,
  registrationMachine,
  eventMachine,
  kycMachine,
  waitlistMachine,
  timingCorrectionMachine,
  payoutMachine,
  webhookMachine,
  authOtpReducer,
  initialAuthOtpState,
  checkoutFlowReducer,
  initialCheckoutFlowState,
  checkoutStepNumber,
  runnerHubReducer,
  initialRunnerHubState,
  expoMachineReducer,
  initialExpoMachineState,
} from "../state-machines";

describe("Domain Lifecycle State Machines (Backend)", () => {
  it("enforces orderMachine payment & refund transitions and blocks illegal reverts", () => {
    expect(orderMachine.canTransition("pending", "paid")).toBe(true);
    expect(orderMachine.canTransition("pending", "capacity_exceeded_refund_pending")).toBe(true);
    expect(orderMachine.canTransition("capacity_exceeded_refund_pending", "refunded")).toBe(true);
    expect(orderMachine.canTransition("paid", "partially_refunded")).toBe(true);
    expect(orderMachine.canTransition("partially_refunded", "refunded")).toBe(true);

    // Illegal transitions
    expect(orderMachine.canTransition("failed", "paid")).toBe(false);
    expect(orderMachine.canTransition("refunded", "paid")).toBe(false);
    expect(orderMachine.canTransition("paid", "pending")).toBe(false);
    expect(orderMachine.isTerminal("refunded")).toBe(true);
    expect(orderMachine.isTerminal("failed")).toBe(true);

    expect(() => orderMachine.assertTransition("refunded", "paid")).toThrow(
      InvalidStateTransitionError
    );
  });

  it("enforces checkoutHoldMachine single-use active -> terminal lifecycle", () => {
    expect(checkoutHoldMachine.canTransition("active", "converted")).toBe(true);
    expect(checkoutHoldMachine.canTransition("active", "expired")).toBe(true);
    expect(checkoutHoldMachine.canTransition("active", "released")).toBe(true);
    expect(checkoutHoldMachine.canTransition("expired", "converted")).toBe(false);
    expect(checkoutHoldMachine.isTerminal("converted")).toBe(true);
  });

  it("enforces registrationMachine transfer & cancellation invariants", () => {
    expect(registrationMachine.canTransition("confirmed", "transferred")).toBe(true);
    expect(registrationMachine.canTransition("confirmed", "cancelled")).toBe(true);
    expect(registrationMachine.canTransition("cancelled", "refunded")).toBe(true);
    expect(registrationMachine.canTransition("cancelled", "transferred")).toBe(false);
    expect(registrationMachine.canTransition("transferred", "confirmed")).toBe(false);
    expect(registrationMachine.isTerminal("transferred")).toBe(true);
  });

  it("enforces kycMachine suspension & approval transitions", () => {
    expect(kycMachine.canTransition("unverified", "pending")).toBe(true);
    expect(kycMachine.canTransition("pending", "verified")).toBe(true);
    expect(kycMachine.canTransition("verified", "suspended")).toBe(true);
    expect(kycMachine.canTransition("suspended", "verified")).toBe(true);
    // Cannot jump straight from unverified -> verified without review
    expect(kycMachine.canTransition("unverified", "verified")).toBe(false);
    expect(kycMachine.canTransition("verified", "pending")).toBe(false);
  });

  it("enforces event, waitlist, timing correction, payout, and webhook lifecycles", () => {
    expect(eventMachine.canTransition("draft", "published")).toBe(true);
    expect(eventMachine.canTransition("cancelled", "published")).toBe(false);

    expect(waitlistMachine.canTransition("waiting", "notified")).toBe(true);
    expect(waitlistMachine.canTransition("notified", "converted")).toBe(true);
    expect(waitlistMachine.canTransition("expired", "converted")).toBe(false);

    expect(timingCorrectionMachine.canTransition("pending", "approved")).toBe(true);
    expect(timingCorrectionMachine.canTransition("rejected", "approved")).toBe(false);

    expect(payoutMachine.canTransition("accruing", "eligible")).toBe(true);
    expect(payoutMachine.canTransition("eligible", "paid")).toBe(true);
    expect(payoutMachine.canTransition("paid", "hold")).toBe(false);

    expect(webhookMachine.canTransition("received", "processed")).toBe(true);
    expect(webhookMachine.canTransition("failed_dead_letter", "processed")).toBe(true);
    expect(webhookMachine.canTransition("processed", "failed_dead_letter")).toBe(false);
  });
});

describe("Frontend Interactive UI State Machines", () => {
  it("transitions authOtpReducer deterministically and ignores out-of-phase events", () => {
    let state = authOtpReducer(initialAuthOtpState, { type: "SET_EMAIL", email: "aarav@doon.in" });
    expect(state.phase).toBe("entering_email");

    // Out-of-phase VERIFY_SUCCEEDED is ignored
    expect(authOtpReducer(state, { type: "VERIFY_SUCCEEDED" })).toEqual(state);

    state = authOtpReducer(state, { type: "SUBMIT_EMAIL" });
    expect(state.phase).toBe("requesting_otp");

    state = authOtpReducer(state, { type: "OTP_SENT", devCode: "123456" });
    expect(state.phase).toBe("entering_otp");

    state = authOtpReducer(state, { type: "SET_CODE", code: "12a34b56" });
    expect(state.phase === "entering_otp" && state.code).toBe("123456");

    state = authOtpReducer(state, { type: "SUBMIT_OTP" });
    expect(state.phase).toBe("verifying_otp");

    state = authOtpReducer(state, { type: "VERIFY_FAILED", error: "Incorrect OTP" });
    expect(state.phase).toBe("entering_otp");
    expect(state.phase === "entering_otp" && state.error).toBe("Incorrect OTP");

    state = authOtpReducer(state, { type: "SUBMIT_OTP" });
    state = authOtpReducer(state, { type: "VERIFY_SUCCEEDED" });
    expect(state.phase).toBe("authenticated");
  });

  it("transitions checkoutFlowReducer across all 3 steps and prevents skipping directly to confirmed", () => {
    let flow = initialCheckoutFlowState;
    expect(checkoutStepNumber(flow)).toBe(1);

    // Cannot jump straight to confirmed from step 1
    const illegal = checkoutFlowReducer(flow, {
      type: "HOLD_CONFIRMED",
      confirmation: {
        orderNumber: "ORD-1",
        registrationCode: "SL-1",
        mode: "instant_free_rsvp",
        totalPaise: 0,
      },
    });
    expect(illegal.phase).toBe("selecting_category");

    flow = checkoutFlowReducer(flow, { type: "PROCEED_TO_DETAILS" });
    expect(flow.phase).toBe("entering_details");
    expect(checkoutStepNumber(flow)).toBe(2);

    flow = checkoutFlowReducer(flow, { type: "SUBMIT_HOLD" });
    expect(flow.phase).toBe("submitting_hold");

    flow = checkoutFlowReducer(flow, { type: "HOLD_FAILED", error: "Sold out" });
    expect(flow.phase).toBe("entering_details");

    flow = checkoutFlowReducer(flow, { type: "SUBMIT_HOLD" });
    flow = checkoutFlowReducer(flow, {
      type: "HOLD_CONFIRMED",
      confirmation: {
        orderNumber: "ORD-2",
        registrationCode: "SL-2",
        mode: "instant_free_rsvp",
        totalPaise: 0,
      },
    });
    expect(flow.phase).toBe("confirmed");
    expect(checkoutStepNumber(flow)).toBe(3);
  });

  it("transitions runnerHubReducer through search -> locked_preview -> unlocked -> transferred", () => {
    let hub = runnerHubReducer(initialRunnerHubState, { type: "START_SEARCH" });
    expect(hub.phase).toBe("searching");

    hub = runnerHubReducer(hub, {
      type: "SEARCH_FOUND",
      result: {
        registrationCode: "SL-7HW4P2",
        eventTitle: "Dehradun Foothills Half Marathon",
        maskedEmail: "aa***@doon.in",
      },
    });
    expect(hub.phase).toBe("locked_preview");

    hub = runnerHubReducer(hub, { type: "UNLOCK_PASS" });
    expect(hub.phase).toBe("unlocked");

    hub = runnerHubReducer(hub, { type: "START_TRANSFER" });
    expect(hub.phase).toBe("transferring");

    hub = runnerHubReducer(hub, {
      type: "TRANSFER_SUCCEEDED",
      newRegistrationCode: "SL-NEW999",
      message: "Transferred!",
    });
    expect(hub.phase).toBe("transferred");
    expect(hub.phase === "transferred" && hub.newRegistrationCode).toBe("SL-NEW999");
  });

  it("tracks orthogonal connectivity, scanner, and sync sub-machines in expoMachineReducer", () => {
    let expo = initialExpoMachineState;
    expo = expoMachineReducer(expo, {
      type: "CHECKIN_RECORDED",
      tone: "ok",
      message: "Checked in Aarav",
      queued: true,
    });
    expect(expo.sync).toBe("queued");

    expo = expoMachineReducer(expo, { type: "SYNC_START" });
    expect(expo.sync).toBe("syncing");

    expo = expoMachineReducer(expo, { type: "SYNC_FAILED", message: "Offline" });
    expect(expo.sync).toBe("sync_error");

    expo = expoMachineReducer(expo, { type: "SYNC_START" });
    expo = expoMachineReducer(expo, { type: "SYNC_SUCCEEDED", message: "Synced 1 check-in" });
    expect(expo.sync).toBe("synced");
  });
});
