# Startline — Production Implementation Plan

> **Brand:** Startline  
> **Launch City:** Dehradun (multi-city scalable across India via normalized `cities` table)  
> **Target:** Full-featured Sports Event, Tournament & Run Club Operating System (zero-edge-case production architecture)  
> **Deployment:** Cloudflare Workers (`@opennextjs/cloudflare`) + Neon PostgreSQL + Drizzle ORM + Cloudflare R2 + Cloudflare KV + Razorpay + Resend

---

## 1. Architecture & Tech Stack (Cloudflare Workers Native)

Every dependency is specifically chosen to run natively on the **Cloudflare Workers** runtime with **₹0 fixed monthly infrastructure cost** at launch and seamless horizontal scaling:

| Layer | Technology | Why It Fits Cloudflare Workers & Minimum Cost |
| :--- | :--- | :--- |
| **Framework** | **Next.js 15 (App Router) + TypeScript** | SSR/ISR for SEO-rich `/events/[slug]`, `/clubs/[slug]`, `/dehradun` city pages; Server Actions & API routes. |
| **Workers Adapter** | **`@opennextjs/cloudflare` + Wrangler** | Official Cloudflare adapter for full Next.js App Router support on Workers (ISR cached in R2/KV). |
| **Database** | **Neon PostgreSQL + Drizzle ORM** | `@neondatabase/serverless` (HTTP/WebSockets) + Cloudflare Hyperdrive pooling; Drizzle has zero heavy binary engines (unlike Prisma) and full SQL transaction support (`SELECT ... FOR UPDATE`). |
| **File Storage** | **Cloudflare R2** | 10 GB free, **₹0 egress** for event posters, club banners, organizer KYC docs, certificate templates, and generated PDFs. |
| **Edge KV & Cron** | **Cloudflare KV + Cron Triggers** | Rate limiting (OTP/API), checkout hold cleanup, recurring club event auto-generation, and session cache. |
| **Payments** | **Razorpay REST API + Web Crypto HMAC** | Direct `fetch` calls + Web Crypto `crypto.subtle` HMAC-SHA256 verification (100% Workers-native, zero Node SDK pitfalls). Ready for **Razorpay Route** split payouts. |
| **Auth** | **Custom Lucia/JWT + HTTP-only Sessions in Postgres (or Better Auth)** | Supports Email OTP, Google OAuth, and Passwordless Runner Hub (`/verify`) cleanly on Workers. |
| **Email** | **Resend (HTTP API)** | 3,000 free transactional emails/month (OTPs, booking confirmations, QR tickets, GST invoices, certificates). |
| **Certificates & OG Cards** | **`pdf-lib` + Satori (`next/og`)** | Pure JS PDF generation + dynamic WhatsApp/Instagram OG & post-checkout viral share cards running natively on Workers (no headless Chrome). |
| **Bot Protection** | **Cloudflare Turnstile** | 100% free invisible/managed bot protection on OTP, free club RSVPs, signup, contact, and Q&A forms. |
| **Observability & QA** | **Sentry (Workers) + Vitest + Playwright** | Free-tier error tracking, dead-letter webhook alerts, unit tests (concurrency/GST/IST streaks), and E2E checkout & offline check-in tests. |
| **Styling & Design** | **Tailwind CSS v4 + Impeccable (`code-first`)** | OKLCH semantic tokens, true light/dark mode, WCAG AA contrast, zero AI-slop patterns, audited via `impeccable`. |

```mermaid
flowchart TD
    subgraph CF["Cloudflare Edge (Workers)"]
        Next["Next.js App Router (@opennextjs/cloudflare)"]
        Cron["Cloudflare Cron (Hold Expiry, Recurring Club Runs, Payout Rollups)"]
        KV["Cloudflare KV (OTP Rate Limits, ISR Cache)"]
        R2["Cloudflare R2 (Posters, Cert PDFs, KYC Docs)"]
    end

    subgraph Data["Database"]
        HD["Cloudflare Hyperdrive"]
        PG["Neon PostgreSQL (Drizzle ORM)"]
    end

    subgraph External["External APIs (HTTP / Webhooks)"]
        RZP["Razorpay (Orders, Webhooks, Refunds, Route-ready)"]
        Resend["Resend (OTP, Tickets, Invoices, Certificates)"]
        WA["WhatsApp Deep Links (wa.me) + Optional Cloud API"]
    end

    Next --> KV
    Next --> R2
    Next --> HD --> PG
    Cron --> HD
    Next --> RZP
    RZP -->|Signed Webhooks| Next
    Next --> Resend
    Next --> WA
```

---

## 2. Complete Feature Scope & Route Map

### A. Public Discovery & Marketplace (SEO-First SSR/ISR)
- `/` — **Dehradun Launch Homepage** (dynamically city-aware):
  - Clean hero with immediate event & run-club discovery + quick search
  - **"Find My Ticket / Race Pass"** bar (Registration ID lookup -> masked preview -> OTP verify)
  - **This Weekend in Dehradun** (recurring run clubs + upcoming sports events)
  - **Featured Races & Tournaments** (category pills, early-bird countdowns, WhatsApp share, bookmark)
  - **Active Run Clubs & Sports Communities**
  - **Browse by Sport** (Running/Marathons, Run Clubs, Cycling, Treks, Pickleball, Badminton, Turf Cricket/Football, Custom)
  - **For Organizers & Club Leads** value strip + CTA
  - DPDPA 2023 Cookie Consent banner + true Light/Dark mode toggle
- `/events` & `/[city]/events` (e.g., `/dehradun/events`) — Multi-facet filter directory (`Search`, `City`, `Sport`, `Event Format: Race / Club / Tournament`, `Price: Free / Paid / Range`, `Date: This Weekend / This Month`, `Distance`, `Show Past Events`).
- `/events/[slug]` — **Event Detail Page**:
  - Rich WhatsApp/Instagram dynamic OG preview card (`/api/og/event/[slug]`)
  - Sticky conversion sidebar with live D/H/M/S countdown, live slot availability (`12 spots left`), category cards, early-bird timer, Razorpay security badge, `Save`, and tracked WhatsApp share
  - Tabs: `Overview`, `Categories & Fees`, `Schedule & Venue (Google Maps)`, `Kit / BIB Expo`, `Rules & Waiver`, `Results` (post-event), `Q&A`
  - Verified Organizer card with response SLA & direct contact
- `/clubs` & `/clubs/[slug]` — **Run Clubs & Recurring Sports Communities**:
  - Branded club profile, member count, weekly/monthly schedule (e.g., *"Every Sunday · 6:00 AM · Rajpur Road"*), upcoming occurrences with 10-second RSVP, member attendance streak leaderboard, and past meetup highlights.
- `/organizers` & `/o/[slug]` — Verified Organizer directory and branded organizer microsites (lifetime events, total participants, bio, upcoming/past events).
- `/for-organizers`, `/pricing`, `/about`, `/contact`, `/privacy`, `/terms`, `/refund-policy`.

### B. 3-Step Multi-Participant Checkout (`/events/[slug]/register`)
- **Step 1 — Select Category, Add-Ons & Quantity:** Supports `individual` (1–10 runners per order) or `team` (Pickleball doubles, Turf cricket/football roster with team name + member fields), optional paid/free **Checkout Add-Ons** (e.g., *With T-Shirt vs. Without T-Shirt*, coffee/breakfast pass, shuttle bus), promo/coupon or sponsor/college **voucher code** validation, **Auto-Waitlist** signup when a category/club is full, and transparent fee breakdown (Ticket + Add-Ons + Platform Fee + GST).
- **Step 2 — Participant Details:** Guest checkout or logged-in `Quick Fill` (reuses saved profile, DOB, T-shirt size, blood group, emergency contact, medical declaration), T-shirt size chart modal, custom organizer questions, digital waiver acceptance with timestamp & IP audit, and **Cloudflare Turnstile** protection on free RSVPs.
- **Step 3 — Atomic Hold, Pay & Viral Share Card:** Reserves slots for 10 minutes with live countdown timer; opens Razorpay modal (UPI / Cards / Net Banking) for paid events, or confirms instantaneously for `₹0` free club RSVPs. Handles browser drop-offs via webhook reconciliation. Immediately displays a personalized **Post-Checkout Viral Share Card** (*"I'm lined up for [Event Name] on Startline!"* via `next/og`) with 1-tap WhatsApp & Instagram Story sharing carrying a referral link.

### C. Runner Hub & Self-Service (`/verify` & `/dashboard/runner`)
- **Passwordless OTP Access (`/verify`):** Enter Email (or Registration ID -> OTP sent to registered email; SMS/WhatsApp pluggable later), protected by Cloudflare Turnstile + KV rate limits. No account required.
- **Digital QR Race Pass & Self-Serve Changes:** HMAC-signed QR code, BIB number, category, purchased add-ons, venue map, BIB Expo timings, add-to-calendar (`.ics`), plus **Self-Serve Ticket Transfer** (transfer BIB to a friend) and **Category Switch** (e.g., 21K -> 10K) prior to the organizer's cutoff date—automatically regenerating the QR pass and logging an audit trail.
- **Results & Timing Splits:** Gun time, net time, pace, overall/gender/age-group rank, checkpoint splits, and **"Request Result Correction"** form.
- **E-Certificates & Invoices:** Downloadable PDF certificate (with QR authenticity verification at `/cert/[hash]`), Instagram/WhatsApp shareable finisher image, and GST tax invoice PDF.
- **Club Attendance & Streaks:** Logged-in runner profile tracks saved details for 1-click weekly RSVPs and club check-in streaks.

### D. Organizer & Club Lead Portal (`/dashboard/organizer`)
- **Onboarding & KYC:** Create organizer profile immediately; draft events/clubs freely; submit KYC (PAN, Bank Account/IFSC, optional GSTIN) for Admin approval before publishing **paid** events.
- **Event & Recurring Club Builder:** Create one-off races/tournaments OR recurring weekly/monthly club series (auto-generates next 4 occurrences via Cron; cancel/reschedule single occurrence with participant email alert).
- **Category, Add-Ons & Pricing Engine:** Multiple tiers, early-bird deadlines, capacity caps, optional **Checkout Add-Ons** (T-shirt/breakfast/shuttle), age/gender eligibility rules, team size limits, self-serve transfer/category-switch cutoff toggle, auto-waitlist toggle, custom form builder, coupons, **1-Click Sponsor/College Voucher Batch Generator** (e.g., 50 single-use 100% off codes for colleges/sponsors), and affiliate tracking links (`/r/[code]`).
- **Participant, Migration & Broadcast Tools:** Live registrations table, CSV export, **Bulk CSV / Townscript Participant Importer** (for migrating past rosters or onboarding college/corporate groups in bulk), BIB auto-assignment (by category prefix/range), manual offline/comp entry, **"Notify Confirmed Participants" Broadcast Tool** (batched Resend emails + copy-paste WhatsApp group announcement for rain/fog/route alerts), automated **24-hour & 2-hour pre-event Cron reminders**, refund initiation, GST invoice viewer, and payout ledger.
- **Timing & Certificate Studio:** Upload timing CSV (or connect timing webhook), preview auto-calculated ranks, approve/reject runner correction requests, upload certificate background template + drag/configure text coordinates, and batch-issue/re-issue certificates.

### E. Offline-First Check-In & BIB Expo PWA (`/expo/[eventId]`)
- Dedicated volunteer route (authorized via organizer-issued time-limited volunteer PIN/link).
- Pre-caches signed participant manifest (including purchased add-ons & T-shirt size) into **IndexedDB** before doors open.
- Fast camera QR scanner + manual name/BIB/phone search.
- Verifies QR HMAC signature **completely offline**, displays exact kit checklist (*"Hand over: BIB #1042 + Size M T-Shirt + Coffee Pass"*), records check-in + optional ID photo note, prevents double check-ins with clear warning, and auto-syncs to PostgreSQL when connectivity returns.

### F. Platform Admin Console (`/admin`)
- Organizer KYC verification queue (Approve / Reject with reason / Suspend).
- Event moderation & featured-event curation.
- City manager (toggle active cities — launch with Dehradun, enable Mussoorie/Rishikesh/Chandigarh/Delhi/Bengaluru with 1 click).
- Financial reconciliation, refund disputes, payout batch marking (`pending` -> `settled` + UTR reference), and immutable audit log viewer.

---

## 3. Database Schema (PostgreSQL + Drizzle ORM)

Core normalized tables designed for strict integrity and zero edge-case drift:

1. **`cities`**: `id`, `slug` (unique, e.g. `dehradun`), `name`, `state`, `is_active`, `is_featured`, `display_order`
2. **`users`**: `id`, `email` (unique), `phone`, `name`, `role` (`runner | organizer | admin`), `avatar_url`, `profile_json` (DOB, gender, blood group, emergency contact, T-shirt size for Quick Fill), `anonymized_at`, `created_at`
3. **`sessions` & `otp_tokens`**: HTTP-only session tokens; hashed OTPs with `expires_at`, `attempts`, `purpose`
4. **`organizers`**: `id`, `owner_user_id`, `slug` (unique), `name`, `type` (`race_organizer | run_club | venue | college`), `city_id`, `kyc_status` (`unverified | pending | verified | suspended`), `kyc_docs_r2_key`, `gstin`, `bank_details_encrypted`, `razorpay_linked_account_id` (ready for Route), `bio`, `socials_json`
5. **`clubs` & `club_memberships`**: Recurring club identity (`slug`, `organizer_id`, `city_id`, `sport_type`, `recurrence_rule`, `default_venue`, `is_free`), member streaks (`attendance_count`, `current_streak`, `last_attended_at`)
6. **`events`**: `id`, `organizer_id`, `club_id` (nullable), `city_id`, `slug` (unique), `title`, `sport_type`, `format` (`race | club_meetup | tournament | workshop`), `status` (`draft | pending_review | published | cancelled | completed`), `start_at` (timestamptz, displayed in IST), `end_at`, `registration_closes_at`, `venue_name`, `venue_lat`, `venue_lng`, `expo_details_json`, `custom_fields_schema`, `waiver_text`, `poster_r2_key`, `is_featured`
7. **`event_categories`**: `id`, `event_id`, `name`, `distance_km`, `registration_mode` (`individual | team`), `team_size_min`, `team_size_max`, `price_paise`, `early_bird_price_paise`, `early_bird_ends_at`, `capacity`, `reserved_count`, `confirmed_count`, `min_age`, `max_age`, `gender_restriction`, `bib_prefix`, `bib_start_num`, `is_archived`
8. **`checkout_holds`**: `id`, `event_id`, `category_id`, `quantity`, `unit_price_paise`, `coupon_id`, `affiliate_code`, `expires_at`, `status` (`active | converted | expired | released`)
9. **`orders`**: `id`, `order_number`, `event_id`, `buyer_user_id`, `buyer_email`, `buyer_phone`, `subtotal_paise`, `discount_paise`, `platform_fee_paise`, `gst_paise`, `total_paise`, `status` (`pending | paid | failed | partially_refunded | refunded`), `razorpay_order_id` (unique), `razorpay_payment_id` (unique), `gst_invoice_number`, `created_at`
10. **`registrations`**: `id`, `registration_code` (unique short code e.g. `SL-7HW4P2`), `order_id`, `event_id`, `category_id`, `team_id` (nullable), `participant_name`, `participant_email`, `participant_phone`, `dob`, `gender`, `tshirt_size`, `emergency_contact`, `custom_answers_json`, `waiver_accepted_at`, `waiver_ip`, `bib_number`, `qr_hmac`, `status` (`confirmed | cancelled | refunded`), `checked_in_at`, `checked_in_by`, `checkin_note`
11. **`coupons` & `affiliates`**: Coupon rules (`code`, `discount_type`, `value`, `max_uses`, `used_count`, `valid_until`) and affiliate attribution (`code`, `commission_bps`, `clicks`, `conversions`)
12. **`timing_results` & `result_corrections`**: `registration_id`, `gun_time_ms`, `net_time_ms`, `pace_sec_per_km`, `splits_json`, `overall_rank`, `gender_rank`, `age_group_rank`, `status` (`ok | dnf | dq | dns`); runner correction requests with admin resolution log
13. **`certificates`**: `id`, `registration_id`, `verify_hash` (unique), `template_r2_key`, `pdf_r2_key`, `version`, `issued_at`
14. **`payout_ledger`**: `id`, `organizer_id`, `event_id`, `gross_paise`, `gateway_fee_paise`, `platform_fee_paise`, `refunds_paise`, `net_payable_paise`, `status` (`accruing | hold | eligible | paid`), `utr_number`, `settled_at`
15. **`webhook_events` & `audit_logs`**: Idempotency log for every Razorpay webhook event ID (plus `status: processed | failed_dead_letter` for automated alerting); immutable audit trail for admin/organizer mutations.
16. **`event_addons` & `registration_addons`**: Optional paid/free add-ons per event (`name`, `price_paise`, `capacity`, `claimed_count`, `show_at_expo`) linked to individual registrations for expo kit handoff.
17. **`waitlist_entries`**: `id`, `event_id`, `category_id`, `email`, `phone`, `position`, `status` (`waiting | notified | converted | expired`), `notified_until`.
18. **`registration_transfers`**: Immutable audit log of self-serve BIB transfers & category switches (`registration_id`, `transfer_type`, `from_json`, `to_json`, `old_qr_hmac_revoked`, `created_at`).
19. **`event_broadcasts`**: Organizer announcement log (`event_id`, `sender_user_id`, `subject`, `body`, `recipient_count`, `sent_at`) + Cron reminder tracking (`reminder_24h_sent_at`, `reminder_2h_sent_at`).

---

## 4. Exhaustive Edge-Case Matrix (Built In From Day 1)

| Domain | Edge Case | Concrete Engineering Safeguard |
| :--- | :--- | :--- |
| **Inventory & Concurrency** | Two runners try to buy the last 1 slot simultaneously | Atomic PostgreSQL `UPDATE event_categories SET reserved_count = reserved_count + $qty WHERE id = $id AND (confirmed_count + reserved_count + $qty) <= capacity RETURNING *` inside a transaction. |
| **Inventory & Concurrency** | User abandons Razorpay modal without paying | `checkout_holds` have a 10-minute `expires_at`; Cloudflare Cron runs every 2 minutes to release expired holds, decrement `reserved_count`, and notify the next `waitlist_entries` user if enabled. |
| **Pricing** | Early-bird deadline passes while user is filling Step 2 | Price is locked on `checkout_hold` creation for the 10-min hold window; if hold expires, user must refresh pricing before payment. |
| **Payments (UPI)** | Runner pays in GPay/PhonePe and closes browser before redirect | **Webhook-first confirmation:** `payment.captured` webhook creates `registrations`, assigns BIBs, generates GST invoice, and emails QR pass. Frontend polls `/api/orders/[id]/status` with graceful "Payment verifying..." state. |
| **Payments** | Duplicate Razorpay webhook or double-click submit | Unique index on `webhook_events.external_id` and `orders.razorpay_payment_id`; transactional idempotency check returns `200 OK` safely. |
| **Payments** | Razorpay webhook handler throws an unexpected error | Catch & persist to `webhook_events` as `failed_dead_letter`, fire immediate Sentry exception + admin alert email so zero paid bookings are ever silently dropped. |
| **Payments** | Payment captured *after* a hold expired on a sold-out race | Auto-detect `capacity_exceeded_post_capture`, flag order for instant auto-refund via Razorpay Refund API + alert organizer & runner immediately. |
| **Transfers & Switches** | Runner transfers BIB to a friend, then tries to scan old QR code at expo | Transfer invalidates old `qr_hmac` immediately, issues new `registration_code` + `qr_hmac` to recipient, emails both parties, and logs in `registration_transfers`. Disallowed past organizer cutoff or after check-in. |
| **Organizer Fraud** | Unverified user creates a fake marathon to collect money | Paid events require `organizer.kyc_status === 'verified'` + Admin publish approval. Free club runs can publish with lightweight email verification + instant abuse report/takedown. |
| **Organizer Edits** | Organizer tries to delete or lower capacity of a category with existing bookings | Hard server guard: disallow deleting any category with `confirmed_count > 0` (allow archiving/closing instead); disallow setting `capacity < confirmed_count + reserved_count`. |
| **Offline Expo Check-In** | Zero mobile network at race expo / stadium | PWA caches manifest (including add-ons & T-shirt sizes) in IndexedDB; QR payload includes HMAC-SHA256 signature verifiable locally; offline scans queue in IndexedDB and batch-sync with idempotent conflict detection ("Already checked in at 06:14 AM"). |
| **Recurring Clubs** | Midnight IST rollover breaks attendance streaks or dates | Store all timestamps in UTC (`timestamptz`), compute all display dates, cutoffs, and streak weeks strictly in `Asia/Kolkata` (`+05:30`). |
| **Bot & Spam Abuse** | Bots flood free run-club RSVPs or spam OTPs to exhaust Resend quota | **Cloudflare Turnstile** (free) on OTP, free RSVPs, signup, contact & Q&A + Cloudflare KV rate limiter (max 3 OTPs / 15 min per email, max 10 / 15 min per IP). |
| **Privacy & Security** | Attacker enumerates Registration IDs on "Lost your ticket?" to scrape PII | Lookup endpoint returns only masked event name + masked email (`r***@gmail.com`) and requires OTP verification before revealing pass/PII. |
| **DPDPA 2023** | User requests data deletion after buying a paid ticket | Anonymize `users` & `registrations` PII (`name = "Deleted User"`, null phone/email/DOB/emergency contact) while preserving `orders` & `gst_invoice_number` for statutory Indian tax compliance. |
| **Timing & Certs** | Runner disputes wrong finish time after certificates went out | Runner submits correction in `/verify`; organizer approves -> `timing_results` updates -> `certificates.version` increments and re-issues updated PDF + new email automatically. |

---

## 5. UI Visual Direction Reference

- Refined visual direction concept saved at [docs/ui-concept.jpg](docs/ui-concept.jpg): crisp architectural off-white canvas (`#F8F9FA`), pure white (`#FFFFFF`) hairline-bordered cards (`#E5E7EB`), deep obsidian ink (`#0B0D12`), and a single sharp electric cobalt accent (`#2563EB`) with cool slate metadata (`#64748B`). Typography pairs a tight-tracked geometric grotesk display face with crisp humanist sans body copy and tabular monospace micro-labels for dates, distances, slot counts, and `₹` prices. **Editorial photography rule:** keep all hero and card photographs completely clean and unobstructed—place captions, status tags, and pricing cleanly outside/below the image frame rather than overlaying floating glass pills on top of photos. Full dark-mode tokens and `DESIGN.md` will be established in Milestone 1 using the `impeccable` skill.

---

## 6. Phased Execution Roadmap (For Next Sessions)

1. **Milestone 1 — Foundation, Design System & Database**
   - Scaffold Next.js App Router + `@opennextjs/cloudflare` + Drizzle ORM + Neon PostgreSQL + Tailwind v4 + Sentry + Vitest.
   - Run Impeccable design direction (`DESIGN.md` + semantic OKLCH tokens + light/dark themes + shared UI primitives matching `docs/ui-concept.jpg`).
   - Push full 19-table PostgreSQL schema + seed Dehradun city, sports taxonomy, and clean dev fixtures.
   - Commit clean foundation.
2. **Milestone 2 — Auth, Turnstile, Organizer KYC & Event/Club Builder**
   - Email OTP + Google OAuth auth with Cloudflare Turnstile & KV rate limiting.
   - Organizer onboarding, KYC upload to R2, Admin verification queue (`/admin`).
   - Event & Recurring Club Builder (categories, checkout add-ons, early-bird, transfer cutoffs, auto-waitlist, custom questions, coupons, 1-click sponsor/college voucher batches, bulk CSV/Townscript importer, affiliate codes).
3. **Milestone 3 — Public Dehradun Marketplace & 3-Step Atomic Checkout**
   - Homepage, `/events`, `/dehradun/events`, `/events/[slug]`, `/clubs`, `/clubs/[slug]`, `/o/[slug]`.
   - Dynamic OG preview cards (`/api/og/...`), post-checkout viral IG/WhatsApp share card, and WhatsApp share links.
   - Atomic `checkout_holds`, 3-step multi-runner/team + add-ons checkout, waitlist signup, Razorpay REST orders + Web Crypto webhook handler + dead-letter alerting + Cron hold expiry & 24h/2h pre-event reminders + GST invoice PDFs.
4. **Milestone 4 — Runner Hub, Offline BIB Expo PWA, Broadcasts, Timing & Certificates**
   - `/verify` passwordless OTP Runner Hub + masked Registration ID lookup + QR race pass + self-serve ticket transfer & category switch.
   - Organizer broadcast alerts (batched Resend + WhatsApp group copy).
   - `/expo/[eventId]` offline-capable QR scanner PWA (IndexedDB + HMAC verification + add-on kit checklist + sync).
   - Timing CSV upload, auto age/gender leaderboards, correction requests, and `pdf-lib` + QR-verified e-certificate generator (`/cert/[hash]`).
5. **Milestone 5 — Hardening, Impeccable Visual Audit & Cloudflare Deployment**
   - DPDPA 2023 cookie modal, data export, and account anonymization.
   - Vitest unit suite (concurrency, GST, IST streaks) + Playwright E2E suite (checkout, transfers, offline check-in) + full `impeccable` visual/a11y audit.
   - Cloudflare Workers deployment guide (`wrangler.toml`, Hyperdrive, R2, KV, Turnstile, Cron, Razorpay webhook URL).
