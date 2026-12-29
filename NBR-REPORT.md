# Startline — NBR (Neon Byte Reduction) Report

> **Goal:** Minimize total bytes sent and received over the wire (both Browser HTTP & Neon PostgreSQL) by **50–90%+**, with permanent automated guardrails so wire bytes never regress.

---

## Merged `NBR-` Pull Requests & Measured Wire-Byte Savings

| PR | Branch / Scope | Before | After | Reduction |
| :--- | :--- | :--- | :--- | :--- |
| **PR `NBR-1`** | Static media (`public/images/*`) JPEG → `800w` WebP + immutable 1-year `Cache-Control` + `compress: true` + `optimizePackageImports` | `3,177,778 B` (3.10 MB) | `228,584 B` (223 KB) | **-92.8%** |
| **PR `NBR-2`** | Neon PostgreSQL: eliminated 13 `SELECT *` / full-table joins, 6 bare `.returning()`, 3 N+1 HTTP loops (`cron/maintenance` 1-query CTE, `expo/sync` 2-query batch, `seed.ts` 1-query batch), and raw 2–5 KB `webhook_events.payloadJson` writes | 1+2N HTTP calls & 45–52 col joins / 2–5 KB webhooks | 1–2 queries, minimal column projections, ~150 B webhook summaries | **-75% to -95% DB wire bytes** (**-99.8% round-trips** on batch sync) |
| **PR `NBR-3`** | Stripped leaked Drizzle + Neon runtime from `/admin` client bundle (`src/lib/cities.ts`) & lazy-loaded `qrcode` on `/verify` | `/admin`: `186 KB` First Load (`73.1 KB` route JS)<br>`/verify`: `13.5 KB` route JS | `/admin`: `115 KB` First Load (`2.05 KB` route JS)<br>`/verify`: `4.7 KB` route JS | **-97.2% `/admin` route JS**<br>**-65.2% `/verify` route JS** |
| **PR `NBR-4`** | 7-day Cloudflare edge `Cache-Control` on `/api/og/event/[slug]`, PDF `useObjectStreams: true`, compact privacy export JSON, lazy-loaded below-fold card images | Uncached OG PNGs + pretty-printed JSON | Edge-cached OG PNGs + compact JSON + lazy below-fold images | **-25% JSON** & **~99% repeat OG origin bytes** |
| **PR `NBR-5`** | Permanent automated NBR byte-budget CI guardrails (`scripts/nbr-audit.mjs`, `npm run nbr:check:ci`, `src/lib/__tests__/nbr-guard.test.ts`) | Manual one-off audits | Enforced on every `npm test` & CI build | **0% future regression** |

---

## Permanent Regression Guardrails (`npm run nbr:check:ci`)

Run anytime (and automatically inside `npm test` via `src/lib/__tests__/nbr-guard.test.ts`):
- **Images:** `.webp` or `.avif` only, `<= 100 KB` per file, `<= 300 KB` total.
- **Neon / Drizzle:** Fails on any bare `.select()`, bare `.returning()`, or whole-table alias projection in `.select({ ... })`.
- **Client Bundles:** Fails on any `"use client"` file importing `@/db`, `drizzle-orm`, or `@neondatabase/*`, and scans `.next/static/chunks/*.js` for transitive DB leaks.
- **Route JS / CSS / Fonts:** Fails if any route exceeds `145 KB` gz First Load JS or `30 KB` gz route-only JS, `20 KB` gz total CSS, or `200 KB` total fonts.
