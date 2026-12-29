import { createStateMachine } from "./core";

// ============================================================================
// 1. Order Payment Lifecycle (orders.status)
// ============================================================================

export type OrderStatus =
  | "pending"
  | "paid"
  | "failed"
  | "partially_refunded"
  | "refunded"
  | "capacity_exceeded_refund_pending";

export const orderMachine = createStateMachine<OrderStatus>({
  name: "order",
  initial: "pending",
  transitions: {
    pending: ["paid", "failed", "capacity_exceeded_refund_pending"],
    paid: ["partially_refunded", "refunded"],
    partially_refunded: ["refunded"],
    capacity_exceeded_refund_pending: ["refunded"],
    failed: [],
    refunded: [],
  },
});

// ============================================================================
// 2. Checkout Hold Lifecycle (checkout_holds.status)
// ============================================================================

export type CheckoutHoldStatus = "active" | "converted" | "expired" | "released";

export const checkoutHoldMachine = createStateMachine<CheckoutHoldStatus>({
  name: "checkout_hold",
  initial: "active",
  transitions: {
    active: ["converted", "expired", "released"],
    converted: [],
    expired: [],
    released: [],
  },
});

// ============================================================================
// 3. Registration / BIB Pass Lifecycle (registrations.status)
// ============================================================================

export type RegistrationStatus = "confirmed" | "cancelled" | "refunded" | "transferred";

export const registrationMachine = createStateMachine<RegistrationStatus>({
  name: "registration",
  initial: "confirmed",
  transitions: {
    confirmed: ["transferred", "cancelled", "refunded"],
    cancelled: ["refunded"],
    transferred: [],
    refunded: [],
  },
});

// ============================================================================
// 4. Event Publishing Lifecycle (events.status)
// ============================================================================

export type EventStatus =
  | "draft"
  | "pending_review"
  | "published"
  | "cancelled"
  | "completed";

export const eventMachine = createStateMachine<EventStatus>({
  name: "event",
  initial: "draft",
  transitions: {
    draft: ["pending_review", "published", "cancelled"],
    pending_review: ["published", "draft", "cancelled"],
    published: ["completed", "cancelled"],
    cancelled: [],
    completed: [],
  },
});

// ============================================================================
// 5. Organizer KYC Lifecycle (organizers.kyc_status)
// ============================================================================

export type KycStatus = "unverified" | "pending" | "verified" | "suspended";

export const kycMachine = createStateMachine<KycStatus>({
  name: "organizer_kyc",
  initial: "unverified",
  transitions: {
    unverified: ["pending"],
    pending: ["verified", "unverified", "suspended"],
    verified: ["suspended"],
    suspended: ["pending", "verified"],
  },
});

// ============================================================================
// 6. Waitlist Offer Lifecycle (waitlist.status)
// ============================================================================

export type WaitlistStatus = "waiting" | "notified" | "converted" | "expired";

export const waitlistMachine = createStateMachine<WaitlistStatus>({
  name: "waitlist",
  initial: "waiting",
  transitions: {
    waiting: ["notified", "expired"],
    notified: ["converted", "expired"],
    converted: [],
    expired: [],
  },
});

// ============================================================================
// 7. Timing Correction Lifecycle (timing_corrections.status)
// ============================================================================

export type TimingCorrectionStatus = "pending" | "approved" | "rejected";

export const timingCorrectionMachine = createStateMachine<TimingCorrectionStatus>({
  name: "timing_correction",
  initial: "pending",
  transitions: {
    pending: ["approved", "rejected"],
    approved: [],
    rejected: [],
  },
});

// ============================================================================
// 8. Organizer Payout Lifecycle (payouts.status)
// ============================================================================

export type PayoutStatus = "accruing" | "hold" | "eligible" | "paid";

export const payoutMachine = createStateMachine<PayoutStatus>({
  name: "payout",
  initial: "accruing",
  transitions: {
    accruing: ["hold", "eligible"],
    hold: ["eligible"],
    eligible: ["paid"],
    paid: [],
  },
});

// ============================================================================
// 9. Webhook Processing Lifecycle (webhook_events.status)
// ============================================================================

export type WebhookStatus = "received" | "processed" | "failed_dead_letter";

export const webhookMachine = createStateMachine<WebhookStatus>({
  name: "webhook",
  initial: "received",
  transitions: {
    received: ["processed", "failed_dead_letter"],
    failed_dead_letter: ["processed"],
    processed: [],
  },
});
