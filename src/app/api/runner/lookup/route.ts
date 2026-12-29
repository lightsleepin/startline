import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { events, getDb, registrations } from "@/db";
import { isDbConfigured } from "@/lib/auth";
import { maskEmail } from "@/lib/crypto";
import { checkRateLimit } from "@/lib/turnstile";

/**
 * Masked Registration ID lookup ("Lost your ticket?").
 * Returns ONLY event title and masked email (e.g. a***v@doon.in) to prevent PII scraping.
 */
export async function GET(request: Request) {
  const ip =
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "local";

  const limit = await checkRateLimit({
    key: `lookup:ip:${ip}`,
    limit: 20,
    windowMs: 15 * 60 * 1000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many lookup attempts. Please wait 15 minutes." },
      { status: 429 }
    );
  }

  const url = new URL(request.url);
  const code = url.searchParams.get("code")?.trim().toUpperCase();
  if (!code || code.length < 4) {
    return NextResponse.json({ error: "Enter a valid Registration ID (e.g. SL-7HW4P2)." }, { status: 400 });
  }

  if (!isDbConfigured()) {
    return NextResponse.json({
      found: true,
      registrationCode: code,
      eventTitle: "Dehradun Foothills Half Marathon",
      maskedEmail: maskEmail("aarav.negi@doon.in"),
      requiresOtp: true,
    });
  }

  const db = getDb();
  const rows = await db
    .select({
      registrationCode: registrations.registrationCode,
      participantEmail: registrations.participantEmail,
      eventTitle: events.title,
    })
    .from(registrations)
    .innerJoin(events, eq(registrations.eventId, events.id))
    .where(eq(registrations.registrationCode, code))
    .limit(1);

  if (rows.length === 0) {
    return NextResponse.json({ found: false, error: "Registration ID not found." }, { status: 404 });
  }

  return NextResponse.json({
    found: true,
    registrationCode: rows[0].registrationCode,
    eventTitle: rows[0].eventTitle,
    maskedEmail: maskEmail(rows[0].participantEmail),
    requiresOtp: true,
  });
}
