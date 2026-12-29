import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { isDbConfigured } from "@/lib/auth";
import { timingSafeEqualStr } from "@/lib/crypto";

/**
 * Cloudflare Cron maintenance endpoint (runs every 2 minutes via wrangler.jsonc).
 * Single-round-trip CTE atomically expires stale checkout holds and releases reserved capacity
 * (replaces 1+N Neon HTTP round-trips with 1 query).
 */
export async function POST(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization") ?? "";

  if (process.env.NODE_ENV === "production" && !cronSecret) {
    return NextResponse.json({ error: "CRON_SECRET is not configured." }, { status: 503 });
  }

  if (cronSecret && !timingSafeEqualStr(auth, `Bearer ${cronSecret}`)) {
    return NextResponse.json({ error: "Unauthorized cron trigger." }, { status: 401 });
  }

  if (!isDbConfigured()) {
    return NextResponse.json({ ok: true, releasedHolds: 0, mode: "dev" });
  }

  const db = getDb();
  const result = await db.execute(sql`
    WITH expired AS (
      UPDATE checkout_holds
      SET status = 'expired'
      WHERE status = 'active' AND expires_at < NOW()
      RETURNING category_id, quantity, coupon_id
    ),
    agg AS (
      SELECT category_id, SUM(quantity)::int AS qty
      FROM expired
      GROUP BY category_id
    ),
    upd_cat AS (
      UPDATE event_categories ec
      SET reserved_count = GREATEST(0, ec.reserved_count - agg.qty)
      FROM agg
      WHERE ec.id = agg.category_id
    ),
    coupon_agg AS (
      SELECT coupon_id, COUNT(*)::int AS cnt
      FROM expired
      WHERE coupon_id IS NOT NULL
      GROUP BY coupon_id
    ),
    upd_coupons AS (
      UPDATE coupons c
      SET used_count = GREATEST(0, c.used_count - coupon_agg.cnt)
      FROM coupon_agg
      WHERE c.id = coupon_agg.coupon_id
    )
    SELECT COUNT(*)::int AS released_holds FROM expired
  `);

  const rows = (result as unknown as { rows?: { released_holds?: number }[] }).rows;
  const releasedHolds = Number(rows?.[0]?.released_holds ?? 0);

  return NextResponse.json({ ok: true, releasedHolds });
}
