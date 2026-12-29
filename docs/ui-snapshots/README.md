# Startline — Visual UI Snapshots

This directory stores **before** and **after** visual snapshots for every major UI change in Startline, as required by [`AGENTS.md`](../../AGENTS.md#1-visual-snapshot-rule-for-major-ui-changes-mandatory).

> Keeping screenshots in `docs/ui-snapshots/` (instead of `public/images/`) preserves a permanent visual audit trail without adding a single byte to production wire payloads.

## Snapshot History

### 1. Explicit State Machines & Deterministic UX Upgrade

- **Before (Baseline Composite):** [`before-state-machines.png`](./before-state-machines.png)
  - Individual baseline captures: [`before/login.png`](./before/login.png), [`before/register.png`](./before/register.png), [`before/verify.png`](./before/verify.png), [`before/expo.png`](./before/expo.png)
- **After (Upgraded Composite):** [`after-state-machines.png`](./after-state-machines.png) *(commit `1e437cb`)*
- **Per-Feature After Snapshots:**
  - [`auth-otp-state-machine.png`](./auth-otp-state-machine.png) — Passwordless OTP flow with deterministic phase badge, disabled busy states, and safe error recovery
  - [`checkout-state-machine.png`](./checkout-state-machine.png) — 3-step checkout wizard with explicit machine phase badge and discriminated confirmation guard
  - [`runner-hub-state-machine.png`](./runner-hub-state-machine.png) — Runner Hub lookup, unlock, and BIB transfer state machine with 3-stage lifecycle strip and loading/transferred states
  - [`expo-pwa-state-machine.png`](./expo-pwa-state-machine.png) — Offline BIB Expo check-in PWA with explicit connectivity, scanner, and `SYNC` queue state badges
