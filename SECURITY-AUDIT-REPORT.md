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

---

## Verification Evidence
- **TypeScript:** `npm run typecheck` — 0 errors.
- **Automated Tests:** `npm test` — 5 test suites, 24/24 tests passing (including AES-256-GCM tamper detection, HTML escaping, filename header sanitization, CSV formula neutralization, and GPX 2 MB DoS guard in `src/lib/__tests__/security.test.ts`).
- **Production Build:** `npm run build` — 32/32 routes compiled cleanly.

## Pre-Production Owner Checklist (External Controls)
1. Set strong 64-char random secrets for `SESSION_SECRET`, `DATA_ENCRYPTION_KEY`, `QR_HMAC_SECRET`, and `CRON_SECRET` via `npx wrangler secret put`.
2. Replace in-memory `checkRateLimit` backing store with Cloudflare KV / Durable Object rate-limiting binding when deploying across multiple Workers isolates.
3. Configure Cloudflare Turnstile production Site Key & Secret Key and Razorpay live webhook secret before accepting real INR payments.
