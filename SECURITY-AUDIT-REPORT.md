# Startline — Security Audit Report

> **Methodology:** Cloudflare `security-audit-skill` (trust-boundary, authorization, lifecycle, financial integrity, and injection/DoS analysis)  
> **Scope:** Full `src/` codebase, API routes, database schema, crypto/auth utilities, and `next.config.ts`  
> **Status:** All confirmed findings remediated in atomic commits and verified with automated regression tests.

---

## Summary of Confirmed Findings & Remediations

| ID | Severity | Finding | Affected Surface | Fix Commit |
| :--- | :--- | :--- | :--- | :--- |
| **SA-01** | **Critical** | Unauthenticated BIB transfer / QR revocation (any caller with a registration code could steal a pass) | `POST /api/runner/transfer` | `dba2b2a` |
| **SA-02** | **Critical** | Open unauthenticated email relay + HTML injection in organizer broadcasts | `POST /api/organizer/broadcast` | `dba2b2a` |
| **SA-03** | **Critical** | Unauthenticated check-in sync allowing arbitrary participant check-in across events | `POST /api/expo/[eventId]/sync` | `dba2b2a` |
| **SA-04** | **High** | Cross-organizer IDOR on voucher batch generation (missing `eventId` ownership verification) | `POST /api/organizer/vouchers` | `dba2b2a` |
| **SA-05** | **High** | Fail-open Cron maintenance endpoint when `CRON_SECRET` is unset | `POST /api/cron/maintenance` | `dba2b2a` |
| **SA-06** | **High** | Checkout price tampering via client-supplied `addonsTotalPaise` & hardcoded 100%-off demo coupons active in production/DB mode | `POST /api/checkout/hold` | `35eec02` |
| **SA-07** | **High** | GST Invoice & Finisher Certificate PDF forgery via untrusted URL query parameters + missing invoice owner auth | `GET /api/invoices/[orderNumber]/pdf`, `GET /api/certificates/[hash]/pdf` | `35eec02` |
| **SA-08** | **High** | Plaintext storage of organizer PAN & bank details + fail-open dev OTP bypass if DB misconfigured | `POST /api/organizer/kyc`, `POST /api/auth/otp/*` | `2ebe2b2` |
| **SA-09** | **Medium** | Missing authentication on CPU-heavy organizer CSV & timing upload routes | `POST /api/organizer/import-csv`, `POST /api/timing/upload` | `dba2b2a` |
| **SA-10** | **Medium** | Missing HTTP security headers (`CSP`, `HSTS`, `X-Frame-Options`, `X-Content-Type-Options`, `Permissions-Policy`) | `next.config.ts` | `810694f` |
| **SA-11** | **Medium** | Missing rate limits on public lookup, waitlist, and timing correction endpoints | `/api/runner/lookup`, `/api/checkout/waitlist`, `/api/timing/correction` | `810694f` |
| **SA-12** | **Medium** | `Content-Disposition` filename header injection, CSV Excel/DDE formula injection, and unbounded GPX XML size DoS | `src/lib/crypto.ts`, `src/lib/csv.ts`, `src/lib/gpx.ts` | `35eec02`, `810694f` |
| **SA-13** | **High** | Single-use sponsor/college voucher replay (non-atomic `coupons.used_count` check never incremented on checkout or released on hold expiry) | `POST /api/checkout/hold`, `POST /api/cron/maintenance` | `8db815a` |
| **SA-14** | **High** | Draft, cancelled, or closed-registration event checkout bypass if `categoryId` was supplied directly | `POST /api/checkout/hold` | `8db815a` |
| **SA-15** | **High** | Razorpay webhook marked orders `paid` without verifying `payment.amount === order.totalPaise` and `currency === "INR"` | `POST /api/webhooks/razorpay` | `8db815a` |
| **SA-16** | **High** | Missing CSRF `Origin` vs `Host` validation and JSON `Content-Type` enforcement on cookie-authenticated mutating `/api/*` routes | `src/middleware.ts` | `6252581` |
| **SA-17** | **Medium** | Suspended organizers could bypass suspension by creating a second KYC profile; admin routes failed open when DB unconfigured in production | `POST /api/organizer/kyc`, `/api/admin/kyc`, `/api/admin/cities` | `6252581` |
| **SA-18** | **Medium** | No edge request body size guard (`> 1 MB` → `413`) before JSON parsing on mutating API routes | `src/middleware.ts` | `6252581` |

---

## Verification Evidence
- **TypeScript:** `npm run typecheck` — 0 errors.
- **Automated Tests:** `npm test` — 6 test suites, 32/32 tests passing (including AES-256-GCM tamper detection, HTML escaping, filename header sanitization, CSV formula neutralization, GPX 2 MB DoS guard, edge CSRF/Content-Type/size middleware guards in `src/lib/__tests__/security.test.ts`, and Neon wire-byte guardrails in `src/lib/__tests__/nbr-guard.test.ts`).
- **Production Build & NBR Wire-Byte CI:** `npm run build && npm run nbr:check:ci` — all routes compiled cleanly and all byte budgets passing.

## Pre-Production Owner Checklist (External Controls)
1. Set strong 64-char random secrets for `SESSION_SECRET`, `DATA_ENCRYPTION_KEY`, `QR_HMAC_SECRET`, and `CRON_SECRET` via `npx wrangler secret put`.
2. Replace in-memory `checkRateLimit` backing store with Cloudflare KV / Durable Object rate-limiting binding when deploying across multiple Workers isolates.
3. Configure Cloudflare Turnstile production Site Key & Secret Key and Razorpay live webhook secret before accepting real INR payments.
