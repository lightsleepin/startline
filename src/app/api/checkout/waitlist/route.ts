import { NextResponse } from "next/server";
import { z } from "zod";
import { eq, sql } from "drizzle-orm";
import { getDb, waitlistEntries } from "@/db";
import { isDbConfigured } from "@/lib/auth";
import { checkRateLimit } from "@/lib/turnstile";

const WaitlistSchema = z.object({
  eventId: z.string().min(1),
  categoryId: z.string().min(1),
  email: z.string().trim().email().transform((v) => v.toLowerCase()),
  phone: z.string().trim().min(10).max(15).optional(),
});

export async function POST(request: Request) {
  try {
    const ip =
      request.headers.get("cf-connecting-ip") ??
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      "local";
    const limit = await checkRateLimit({
      key: `waitlist:ip:${ip}`,
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (!limit.allowed) {
      return NextResponse.json({ error: "Too many waitlist requests." }, { status: 429 });
    }
    const body = await request.json();
    const parsed = WaitlistSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Enter a valid email to join the waitlist." }, { status: 400 });
    }

    if (!isDbConfigured()) {
      return NextResponse.json({
        ok: true,
        position: 1,
        message: "Added to waitlist. You'll be emailed automatically if a slot opens up.",
      });
    }

    const db = getDb();
    const [{ maxPos }] = await db
      .select({ maxPos: sql<number>`coalesce(max(${waitlistEntries.position}), 0)` })
      .from(waitlistEntries)
      .where(eq(waitlistEntries.categoryId, parsed.data.categoryId));

    const position = Number(maxPos) + 1;
    await db.insert(waitlistEntries).values({
      eventId: parsed.data.eventId,
      categoryId: parsed.data.categoryId,
      email: parsed.data.email,
      phone: parsed.data.phone ?? null,
      position,
    });

    return NextResponse.json({ ok: true, position });
  } catch (err) {
    console.error("Waitlist error:", err);
    return NextResponse.json({ error: "Unable to join waitlist." }, { status: 500 });
  }
}
