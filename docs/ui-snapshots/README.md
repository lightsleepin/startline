# Startline — Visual UI Snapshots

This directory stores **before** and **after** visual snapshots for every major UI change in Startline, as required by [`AGENTS.md`](../../AGENTS.md#1-visual-snapshot-rule-for-major-ui-changes-mandatory).

> Keeping screenshots in `docs/ui-snapshots/` (instead of `public/images/`) preserves a permanent visual audit trail without adding a single byte to production wire payloads.

## Snapshot History

### 1. Explicit State Machines & Deterministic UX Upgrade

- **Before (Baseline Composite):** [`before-state-machines.png`](./before-state-machines.png)
  - Individual baseline captures: [`before/login.png`](./before/login.png), [`before/register.png`](./before/register.png), [`before/verify.png`](./before/verify.png), [`before/expo.png`](./before/expo.png)
- **After (Upgraded Composite):** `after-state-machines.png` *(captured after UI state-machine upgrade)*
- **Per-Feature After Snapshots:**
  - `auth-otp-state-machine.png` — Passwordless OTP flow with deterministic phase badges, resend cooldown, and error recovery
  - `checkout-state-machine.png` — 3-step checkout wizard with explicit machine state indicator, validation guards, and hold-locking feedback
  - `runner-hub-state-machine.png` — Runner Hub lookup, unlock, and BIB transfer state machine with loading/transferred states
  - `expo-pwa-state-machine.png` — Offline BIB Expo check-in PWA with explicit connectivity, scanner, and sync queue state badges
