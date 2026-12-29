# Startline — Explicit State Machines Catalog (`STATE_MACHINES.md`)

> **Architectural Decision:** Replace all **14 implicit state machines** (9 backend domain lifecycles + 5 frontend interactive UI flows) with a **zero-dependency, strictly typed transition-table & discriminated-union state machine layer** in `src/lib/state-machines/`.

## Why This Elevates UX, DX, and AX Simultaneously

| Dimension | Before (Implicit State) | After (Explicit State Machines) |
| :--- | :--- | :--- |
| **UX (User Experience)** | Boolean soup (`loading`, `error`, `unlocked`, `step`) risked stale errors, double submits, missing loading feedback, and ambiguous offline sync status. | Deterministic UI phases, visible machine status pills, safe error recovery, resend/retry flows, and clear server messages when an invalid lifecycle transition is attempted (e.g., transferring a checked-in BIB). |
| **DX (Developer Experience)** | Ad-hoc status strings scattered across 15+ API routes and React components; easy to write illegal transitions (`refunded -> paid`, `suspended -> verified` via KYC). | Single typed source of truth (`src/lib/state-machines/`), `assertTransition()` guards on backend writes, exhaustive `switch` + `useReducer` on frontend, and 100% transition-matrix unit test coverage. |
| **AX (Agent Experience)** | Future AI agents had to grep 30+ files to infer valid lifecycles and edge cases. | Machine-readable transition maps + this `STATE_MACHINES.md` catalog + `AGENTS.md` rules make every valid state, event, guard, and invariant immediately discoverable with zero guesswork. |
| **NBR Wire-Byte Budget** | Heavy external FSM libraries (e.g., XState) add ~20–35 kB gz to client bundles. | Our zero-dependency core is **< 1.5 kB gz**, 100% Cloudflare Workers/Edge compatible, and keeps all NBR budgets green. |

---

## Inventory of All 14 Discovered State Machines

### Part A — Backend Domain Lifecycle Machines (9)

Implemented in [`src/lib/state-machines/domain.ts`](./src/lib/state-machines/domain.ts).

#### 1. Order Payment Lifecycle (`orderMachine`)
- **DB Column:** `orders.status` (`orderStatusEnum`)
- **Surfaces:** `POST /api/checkout/hold`, `POST /api/webhooks/razorpay`, `POST /api/cron/maintenance`
- **Invariants:**
  - `pending -> paid` requires verified Razorpay HMAC signature, `payment.amount === order.totalPaise`, and `currency === "INR"` (`SA-15`).
  - `paid`, `failed`, and `refunded` cannot revert to `pending`.

```mermaid
stateDiagram-v2
    [*] --> pending
    pending --> paid : PAYMENT_CAPTURED / FREE_RSVP
    pending --> failed : PAYMENT_FAILED / HOLD_EXPIRED
    pending --> capacity_exceeded_refund_pending : CAPACITY_EXCEEDED
    paid --> partially_refunded : PARTIAL_REFUND
    paid --> refunded : FULL_REFUND
    partially_refunded --> refunded : REMAINING_REFUND
    capacity_exceeded_refund_pending --> refunded : AUTO_REFUND_SETTLED
```

#### 2. Checkout Hold Lifecycle (`checkoutHoldMachine`)
- **DB Column:** `checkout_holds.status` (`checkoutHoldStatusEnum`)
- **Surfaces:** `POST /api/checkout/hold`, `POST /api/webhooks/razorpay`, `POST /api/cron/maintenance`
- **Invariants:** Only `active` holds can convert, expire, or be released; terminal states (`converted`, `expired`, `released`) never reopen. Expiry atomically decrements `event_categories.reserved_count` and `coupons.used_count` (`SA-13`).

```mermaid
stateDiagram-v2
    [*] --> active
    active --> converted : ORDER_PAID
    active --> expired : TTL_ELAPSED
    active --> released : USER_CANCELLED / PAYMENT_FAILED
```

#### 3. Registration / BIB Pass Lifecycle (`registrationMachine`)
- **DB Column:** `registrations.status` (`registrationStatusEnum`)
- **Surfaces:** `POST /api/checkout/hold`, `POST /api/runner/transfer`, `POST /api/expo/[eventId]/sync`, `POST /api/webhooks/razorpay`
- **Invariants:** Only `confirmed` registrations with `checkedInAt === null` may transition to `transferred`, `cancelled`, or `refunded`. Transferred passes immediately revoke their old QR HMAC token.

```mermaid
stateDiagram-v2
    [*] --> confirmed
    confirmed --> transferred : BIB_TRANSFERRED (not checked in)
    confirmed --> cancelled : RUNNER_CANCELLED
    confirmed --> refunded : ORDER_REFUNDED
    cancelled --> refunded : REFUND_SETTLED
```

#### 4. Event Publishing Lifecycle (`eventMachine`)
- **DB Column:** `events.status` (`eventStatusEnum`)
- **Surfaces:** `POST /api/organizer/events`, `POST /api/checkout/hold`
- **Invariants:** Public checkout (`POST /api/checkout/hold`) is strictly gated to `published` events with `registrationClosesAt > NOW()` (`SA-14`).

```mermaid
stateDiagram-v2
    [*] --> draft
    draft --> pending_review : SUBMIT_FOR_REVIEW
    draft --> published : PUBLISH (verified KYC)
    pending_review --> published : ADMIN_APPROVE
    pending_review --> draft : REQUEST_CHANGES
    published --> completed : EVENT_FINISHED
    published --> cancelled : CANCEL_EVENT
    draft --> cancelled : ARCHIVE_DRAFT
```

#### 5. Organizer KYC Lifecycle (`kycMachine`)
- **DB Column:** `organizers.kyc_status` (`kycStatusEnum`)
- **Surfaces:** `POST /api/organizer/kyc`, `POST /api/admin/kyc`, `POST /api/organizer/events`
- **Invariants:** A `suspended` organizer cannot self-submit a new KYC profile to bypass suspension (`SA-17`); only an admin may reinstate (`suspended -> pending` or `suspended -> verified`).

```mermaid
stateDiagram-v2
    [*] --> unverified
    unverified --> pending : SUBMIT_KYC
    pending --> verified : ADMIN_APPROVE
    pending --> unverified : ADMIN_REJECT
    pending --> suspended : ADMIN_SUSPEND
    verified --> suspended : ADMIN_SUSPEND
    suspended --> pending : ADMIN_REINSTATE_REVIEW
    suspended --> verified : ADMIN_REINSTATE
```

#### 6. Waitlist Offer Lifecycle (`waitlistMachine`)
- **DB Column:** `waitlist.status` (`waitlistStatusEnum`)
- **Surfaces:** `POST /api/checkout/waitlist`, `POST /api/cron/maintenance`

```mermaid
stateDiagram-v2
    [*] --> waiting
    waiting --> notified : SLOT_OPENED
    notified --> converted : OFFER_ACCEPTED
    notified --> expired : OFFER_TTL_ELAPSED
    waiting --> expired : EVENT_CLOSED
```

#### 7. Timing Correction Lifecycle (`timingCorrectionMachine`)
- **DB Column:** `timing_corrections.status` (`correctionStatusEnum`)
- **Surfaces:** `POST /api/timing/correction`

```mermaid
stateDiagram-v2
    [*] --> pending
    pending --> approved : ORGANIZER_APPROVE
    pending --> rejected : ORGANIZER_REJECT
```

#### 8. Organizer Payout Lifecycle (`payoutMachine`)
- **DB Column:** `payouts.status` (`payoutStatusEnum`)
- **Surfaces:** Payout ledger & settlement reconciliation

```mermaid
stateDiagram-v2
    [*] --> accruing
    accruing --> hold : COMPLIANCE_HOLD
    accruing --> eligible : EVENT_COMPLETED
    hold --> eligible : HOLD_RELEASED
    eligible --> paid : SETTLEMENT_TRANSFERRED
```

#### 9. Webhook Processing Lifecycle (`webhookMachine`)
- **DB Column:** `webhook_events.status` (`webhookStatusEnum`)
- **Surfaces:** `POST /api/webhooks/razorpay`

```mermaid
stateDiagram-v2
    [*] --> received
    received --> processed : HANDLED_OK
    received --> failed_dead_letter : SIGNATURE_OR_AMOUNT_ERROR
    failed_dead_letter --> processed : MANUAL_REPLAY_OK
```

---

### Part B — Frontend Interactive UI State Machines (5)

Implemented in [`src/lib/state-machines/ui.ts`](./src/lib/state-machines/ui.ts).

#### 10. Passwordless OTP Login Flow (`authOtpReducer`)
- **Component:** [`src/app/login/page.tsx`](./src/app/login/page.tsx)
- **States:** `entering_email` -> `requesting_otp` -> `entering_otp` -> `verifying_otp` -> `authenticated`
- **UX Upgrades:** Explicit phase badge (`STEP 1 · EMAIL` → `STEP 2 · VERIFY CODE`), prevents double submissions, preserves email/role across error retries, cleanly resets OTP/error when switching email.

#### 11. 3-Step Event Checkout Flow (`checkoutReducer`)
- **Component:** [`src/app/events/[slug]/register/page.tsx`](./src/app/events/[slug]/register/page.tsx)
- **States:** `selecting_category` -> `entering_details` -> `submitting_hold` -> `confirmed`
- **UX Upgrades:** Explicit step-machine status badge, impossible to reach `confirmed` without a server `confirmation` payload, preserves form fields when recovering from network/hold errors, disables duplicate clicks while `submitting_hold`.

#### 12. Runner Hub Lookup, Unlock & BIB Transfer Flow (`runnerHubReducer`)
- **Component:** [`src/app/verify/page.tsx`](./src/app/verify/page.tsx)
- **States:** `idle` -> `searching` -> `locked_preview` -> `unlocked` -> `transferring` -> `transferred`
- **UX Upgrades:** Adds previously missing `searching` and `transferring` loading states, surfaces a live pass status pill (`MATCH FOUND · LOCKED` → `CONFIRMED · UNLOCKED` → `TRANSFERRED · OLD QR REVOKED`), and prevents duplicate transfer submissions.

#### 13. Offline BIB Expo Check-In & Sync PWA (`expoReducer`)
- **Component:** [`src/app/expo/[eventId]/page.tsx`](./src/app/expo/[eventId]/page.tsx)
- **Orthogonal Sub-Machines:**
  - **Connectivity:** `online` | `offline`
  - **Sync Engine:** `idle` -> `queued` -> `syncing` -> `synced` | `sync_error`
  - **QR Scanner:** `manual` -> `camera_starting` -> `camera_active` | `camera_error`
- **UX Upgrades:** Clear machine state pills for connectivity, scanner mode, and queue sync status; deterministic retry on `sync_error` without losing queued check-ins.

#### 14. Admin, Organizer Studio & Privacy DPDPA Flows (`asyncActionReducer` & `erasureFlowReducer`)
- **Components:** [`src/app/dashboard/organizer/page.tsx`](./src/app/dashboard/organizer/page.tsx), [`src/app/admin/page.tsx`](./src/app/admin/page.tsx), [`src/app/privacy/page.tsx`](./src/app/privacy/page.tsx)
- **States:**
  - Organizer Studio & Admin City Toggle (`asyncActionReducer`): `idle` -> `submitting` -> `succeeded` | `failed` (with `pendingKey` per-row locking and live status pill).
  - Privacy DPDPA Erasure (`erasureFlowReducer`): `idle` -> `confirming` -> `submitting` -> `succeeded` | `failed` (two-step confirmation guard preventing accidental one-click account anonymization).
