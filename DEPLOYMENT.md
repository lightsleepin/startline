# Deploying Startline on Cloudflare Workers (Minimum-Cost Production Guide)

This guide deploys **Startline** on **Cloudflare Workers** + **Neon PostgreSQL** + **Cloudflare R2** + **Razorpay** + **Resend** at **₹0/month fixed infrastructure cost** on free tiers.

---

## 1. Provision Free-Tier Cloud Services

1. **Neon PostgreSQL (`neon.tech`):**
   - Create a project in `ap-southeast-1` (Singapore — lowest latency to India).
   - Copy the pooled connection string (`DATABASE_URL`).
2. **Cloudflare Dashboard (`dash.cloudflare.com`):**
   - Create an **R2 Bucket** named `startline-media` (10 GB free, ₹0 egress).
   - Create a **KV Namespace** named `startline-edge-kv` (for OTP rate limiting & ISR cache).
   - Create a **Turnstile** widget (free) for your domain (`startline.in`) and copy Site Key + Secret Key.
   - *(Optional)* Create a **Hyperdrive** config pointing to your Neon `DATABASE_URL` for sub-5ms edge connection pooling.
3. **Razorpay (`dashboard.razorpay.com`):**
   - Generate API Key ID + Key Secret.
   - Add Webhook URL: `https://<your-domain>/api/webhooks/razorpay`
   - Subscribe to events: `payment.captured`, `payment.failed`, `refund.processed`.
   - Copy your `RAZORPAY_WEBHOOK_SECRET`.
4. **Resend (`resend.com`):**
   - Verify your sending domain (e.g., `passes@startline.in`) and copy `RESEND_API_KEY`.

---

## 2. Push Schema & Seed Dehradun

```bash
cp .env.example .env.local
# Fill in DATABASE_URL in .env.local

npm run db:push
npm run db:seed
```

---

## 3. Configure Cloudflare Secrets & Deploy

Uncomment `hyperdrive`, `r2_buckets`, and `kv_namespaces` in `wrangler.jsonc` with your real IDs, then set encrypted Worker secrets:

```bash
npx wrangler secret put DATABASE_URL
npx wrangler secret put SESSION_SECRET
npx wrangler secret put DATA_ENCRYPTION_KEY
npx wrangler secret put QR_HMAC_SECRET
npx wrangler secret put RAZORPAY_KEY_ID
npx wrangler secret put RAZORPAY_KEY_SECRET
npx wrangler secret put RAZORPAY_WEBHOOK_SECRET
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put TURNSTILE_SECRET_KEY
npx wrangler secret put CRON_SECRET
```

Build and deploy via `@opennextjs/cloudflare`:

```bash
npm run deploy:check
npm run cf:build
npm run cf:deploy
```

---

## 4. Verify Production Readiness

Run the complete local release gate before pushing or deploying:

```bash
npm run typecheck && npm test && npm run build && npm run nbr:check:ci && npm run deploy:check
```

- **Unit & E2E Tests:** `npm test` (8 suites, 46 tests — pricing/GST, IST streaks, Web Crypto HMAC QR + Razorpay webhooks, AES-256-GCM KYC encryption, Edge CSRF/size middleware, all 14 state machines, NBR guardrails, and E2E API route flows).
- **Wire-Byte Budgets:** `npm run nbr:check:ci` enforces image budgets, Drizzle column projections, client DB isolation, and First Load JS caps.
- **Cron Hold Expiry:** `wrangler.jsonc` triggers every 2 minutes to call `/api/cron/maintenance` (with `CRON_SECRET`) to release abandoned 10-minute checkout holds and restore `coupons.used_count`.
- **Scaling Beyond Dehradun:** Visit `/admin` and toggle any seeded Indian city (`Mussoorie`, `Rishikesh`, `Chandigarh`, `Delhi NCR`, `Bengaluru`, `Mumbai`, `Pune`) to `LIVE` with zero code changes.
