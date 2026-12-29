# Startline — Agent & Engineering Operating Rules (`AGENTS.md`)

This file defines mandatory operating rules for human engineers and AI coding agents working in `/home/antigravity/startline`.

---

## 1. Visual Snapshot Rule for Major UI Changes (Mandatory)

For **any major UI change** (new screens, redesigned flows, layout refactors, state-machine UX upgrades, or design-system updates):

1. **Always save a `before` image first** — before editing any UI components, capture the affected screens and save a combined baseline image under `docs/ui-snapshots/before-<change-slug>.png` (and individual screen captures under `docs/ui-snapshots/before/`).
2. **Always save the latest `after` images** — once the UI change is built and verified, capture the updated screens and save:
   - The combined `after` composite image at `docs/ui-snapshots/after-<change-slug>.png`.
   - Individual per-feature images at `docs/ui-snapshots/<feature-slug>.png` (e.g., `docs/ui-snapshots/checkout-state-machine.png`, `docs/ui-snapshots/auth-otp-state-machine.png`).
3. **Update `docs/ui-snapshots/README.md`** with the change date, commit hash, summary of visual differences, and links to both `before` and `after` images.
4. **Never overwrite historical `before-*` snapshots** — every major UI iteration preserves its own `before-<slug>.png` and `after-<slug>.png` pair so regressions can always be visually audited.
5. **Keep `public/images/*` under NBR budgets** — visual documentation snapshots belong strictly in `docs/ui-snapshots/` (never in `public/images/`), so they never increase production wire bytes.

---

## 2. Explicit State Machine Discipline (UX + DX + AX)

Never introduce implicit boolean-soup (`loading` + `error` + `step` + `done` as independent `useState` flags) or ad-hoc database status string mutations.

1. **Single source of truth:** All domain lifecycles and multi-step UI flows live in `src/lib/state-machines/` using the zero-dependency typed machine core (`src/lib/state-machines/core.ts`).
2. **Backend enforcement:** Every API route that mutates a lifecycle column (`orders.status`, `checkout_holds.status`, `registrations.status`, `events.status`, `organizers.kyc_status`, `waitlist.status`, `timing_corrections.status`, `payouts.status`, `webhook_events.status`) MUST validate the transition through `assertTransition(...)` / `canTransition(...)` before writing to Neon PostgreSQL.
3. **Frontend determinism:** Multi-step UI flows (`login`, `checkout`, `runner hub`, `expo check-in`) use discriminated-union state machines via `useReducer` so impossible UI states cannot compile or render, and every phase exposes clear status badges, loading states, and recovery actions.
4. **Keep `STATE_MACHINES.md` synchronized:** Whenever a state, event, or guard is added or modified, update `STATE_MACHINES.md` (including its Mermaid `stateDiagram-v2` diagram) and `src/lib/__tests__/state-machines.test.ts` in the same PR/commit.

---

## 3. Architecture, Security & Wire-Byte Guardrails

- **Design System:** Follow [`DESIGN.md`](./DESIGN.md) (off-white `#F8F9FA` canvas, pure white hairline-bordered cards, obsidian ink `#0B0D12`, electric cobalt `#2563EB`, zero text/badge overlays on event photography).
- **Cloudflare Workers Compatibility:** No Node-only runtime modules in `src/app/` or `src/lib/`. Use Web Crypto API, Drizzle HTTP/SQL, and Edge-safe Next.js middleware (`src/middleware.ts`).
- **Security Audit Controls:** Preserve all remediations in [`SECURITY-AUDIT-REPORT.md`](./SECURITY-AUDIT-REPORT.md) (`SA-01`–`SA-18`), including Edge CSRF/Content-Type/1 MB body guards, AES-256-GCM KYC encryption, atomic voucher redemption, and Razorpay amount/currency verification.
- **Neon Byte Reduction (NBR) Budgets:** Preserve all rules in [`NBR-REPORT.md`](./NBR-REPORT.md) — zero bare `.select()`, zero bare `.returning()`, zero whole-table joins, zero `@/db` imports in client components, and zero heavy runtime dependencies.

---

## 4. Mandatory Pre-Commit Verification

Every logical change must be committed in its own atomic commit after passing:

```bash
npm run typecheck && npm test && npm run build && npm run nbr:check:ci
```

## 5. Key Repository References

| Document | Purpose |
| :--- | :--- |
| [`AGENTS.md`](./AGENTS.md) | Mandatory agent & engineering rules (this file) |
| [`STATE_MACHINES.md`](./STATE_MACHINES.md) | Complete catalog & Mermaid diagrams of all 14 backend + UI state machines |
| [`DESIGN.md`](./DESIGN.md) | Locked visual design system, typography, and color tokens |
| [`PRODUCT.md`](./PRODUCT.md) | Product architecture & Dehradun launch scope |
| [`SECURITY-AUDIT-REPORT.md`](./SECURITY-AUDIT-REPORT.md) | Confirmed security findings (`SA-01`–`SA-18`) and verification evidence |
| [`NBR-REPORT.md`](./NBR-REPORT.md) | Wire-byte optimization report and permanent CI budgets |
| [`docs/ui-snapshots/README.md`](./docs/ui-snapshots/README.md) | Before/after visual changelog for major UI changes |
