import { NextResponse } from "next/server";
import { and, eq, lt, sql } from "drizzle-orm";
import { checkoutHolds, eventCategories, getDb } from "@/db";
import { isDbConfigured } from "@/lib/auth";

/**
 * Cloudflare Cron maintenance endpoint (runs every 2 minutes via wrangler.jsonc).
 * Releases expired 10-minute checkout holds atomically so abandoned carts never lock capacity.
 */
export async function POST(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (cronSecret && auth !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized cron trigger." }, { status: 401 });
  }

  if (!isDbConfigured()) {
    return NextResponse.json({ ok: true, releasedHolds: 0, mode: "dev" });
  }

  const db = getDb();
  const expired = await db
    .update(checkoutHolds)
    .set({ status: "expired" })
    .where(and(eq(checkoutHolds.status, "active"), lt(checkoutHolds.expiresAt, new Date())))
    .returning();

  for (const hold of expired) {
    await db
      .update(eventCategories)
      .set({
        reservedCount: sql`greatest(0, ${eventCategories.reservedCount} - ${hold.quantity})`,
      })
      .where(eq(eventCategories.id, hold.categoryId));
  }

  return NextResponse.json({ ok: true, releasedHolds: expired.length });
}
