# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

delegated: Next.js (App Router) + TypeScript deployed on Cloudflare Workers via `@opennextjs/cloudflare`, PostgreSQL (Neon via Cloudflare Hyperdrive / `@neondatabase/serverless`) with Drizzle ORM, Cloudflare R2 for media/certificates, Cloudflare KV for rate limiting and edge cache, Razorpay (Web Crypto + REST API) for INR payments, and Resend for transactional email. Chosen for zero-cost free-tier launch, strong SEO for city/event pages, edge performance in India, and full Cloudflare Workers compatibility.

## Users

- **Primary (Participants / Athletes / Community Members):** Runners, cyclists, trekkers, and recreational sports players in Dehradun (expanding across India) looking to discover weekend club runs, timed races, and local sports tournaments, RSVP or register in under 3 minutes, receive instant QR passes, and access timing results and finisher certificates.
- **Secondary (Organizers & Run Club Leads):** Local race directors, weekly/monthly run club organizers, cycling/trek leads, college sports committees, and pickleball/badminton/turf venue operators who need a reliable, low-cost, zero-friction platform to publish events, collect UPI/card payments or free RSVPs, manage recurring meetups, scan QR check-ins offline on event day, and issue automated certificates.
- **Tertiary (Platform Admin / Volunteers):** Platform administrators verifying organizers and managing payouts; race-day volunteers scanning QR passes at BIB expos and club check-ins.

## Product Purpose

Startline is a full-featured sports event and community club operating system launching hyper-locally in **Dehradun** and architected to scale city-by-city across India. It replaces fragmented Google Forms, WhatsApp polls, and discontinued ticketing platforms (like Townscript) with one unified platform for both one-off paid races/tournaments and recurring weekly/monthly clubs.

## Positioning

Unlike national marathon-only directories or clunky legacy timing sites, Startline combines **every-weekend local club rituals** (free/paid weekly run clubs, recurring sports meetups, attendance streaks) with **race-grade event operations** (atomic inventory checkout, Razorpay UPI, offline QR check-in, timing splits, and automated e-certificates)—starting deep in Dehradun before scaling across India.

## Operating Context

- **Discovery & Booking:** Primarily mobile web in India (links shared via WhatsApp groups and Instagram stories), where UPI app-switching and unstable mobile connections are common.
- **Event Day / BIB Expo:** Crowded outdoor start lines, stadiums, and cafes where cellular reception frequently drops; volunteer check-in must work offline with local sync.
- **Time & Currency:** All schedules, cutoffs, and streak boundaries operate in `Asia/Kolkata` (IST) and INR (`₹`).

## Capabilities and Constraints

- **Launch Geography:** City-specific launch in **Dehradun** (with nearby Uttarakhand hubs like Mussoorie/Rishikesh/Haridwar supported in taxonomy), backed by a normalized multi-city database schema so scaling to any Indian city is a configuration toggle with zero code changes.
- **Event & Club Formats:** Marathons & timed races (5K/10K/Half/Full/Ultra/Trail), weekly/monthly run clubs (free or paid RSVPs with attendance streaks), cycling rides & treks, local sports tournaments (pickleball, badminton, turf cricket/football — individual & team), and any recurring weekly/monthly community sport event.
- **Payments & Trust:** Razorpay checkout (UPI, cards, net banking) with webhook-first idempotent order confirmation; Admin KYC verification gate before organizers can accept paid bookings; manual/scheduled organizer payouts initially with Razorpay Route split-payout schema ready from Day 1; zero platform cut on refunds.
- **Minimum Operating Cost:** Built to run on Cloudflare Workers + Neon + R2 + KV + Resend free tiers until revenue scales. SMS/WhatsApp API broadcasts and AI photo search are architected as clean optional modules (Email OTP + `wa.me` share links at launch).
- **Compliance:** India DPDPA 2023 cookie consent, data export, and right-to-erasure (anonymizing PII while retaining legal GST/payment ledger records).
- **Open Decisions:** Exact platform fee percentage (e.g., 0% on first 100 tickets / 2% thereafter) and custom domain name to be finalized before production launch.

## Brand Commitments

- **Name:** Startline
- **Geographic Identity:** City-neutral brand name; Dehradun-first launch copy that adapts dynamically as new cities are enabled.

## Evidence on Hand

- Competitor and feature research completed from `sportifiindia.com` and Indian running/event platforms (India Running, MySamay, Bhaago India, MarathonMitra, BookMyRace, MyRace India).
- No real live Dehradun events, partner logos, or testimonials exist yet—do not fabricate testimonials or fake traction metrics.

## Product Principles

1. **Zero-edge-case reliability:** Every booking, payment webhook, slot lock, and offline check-in must handle failures gracefully—no double bookings, no lost UPI payments, no frozen expo queues.
2. **Weekly habit + milestone races:** Treat recurring club runs and local sports meetups as first-class citizens alongside major timed marathons.
3. **Mobile & WhatsApp-native:** Every event and club page must load fast on 4G, render rich WhatsApp link previews, and complete checkout in under 3 minutes.
4. **City-first depth, nationwide schema:** Curate Dehradun deeply today without hardcoding a single city assumption into the data model or routes.
5. **Minimum burn, modular scale:** Keep fixed infrastructure cost near ₹0 at launch while keeping clean seams for Razorpay Route, WhatsApp API, RFID timing webhooks, and AI photo search.

## Accessibility & Inclusion

- WCAG 2.1 AA baseline across public discovery, checkout, and organizer dashboards; full keyboard navigation, screen-reader-safe form errors, and high-contrast light/dark modes (including outdoor sunlight legibility for race-day QR check-in).
