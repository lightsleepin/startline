import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getDb, registrations, resultCorrections } from "@/db";
import { isDbConfigured } from "@/lib/auth";
import { checkRateLimit } from "@/lib/turnstile";

const CorrectionSchema = z.object({
  bibNumber: z.string().trim().min(1).max(30),
  email: z.string().trim().email(),
  note: z.string().trim().min(5).max(800),
});

export async function POST(request: Request) {
  try {
    const ip =
      request.headers.get("cf-connecting-ip") ??
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      "local";
    const limit = await checkRateLimit({
      key: `correction:ip:${ip}`,
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (!limit.allowed) {
      return NextResponse.json({ error: "Too many correction requests." }, { status: 429 });
    }
    const body = await request.json();
    const parsed = CorrectionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Enter your BIB number, email, and details of the timing discrepancy." },
        { status: 400 }
      );
    }

    if (isDbConfigured()) {
      const db = getDb();
      const [reg] = await db
        .select({ id: registrations.id })
        .from(registrations)
        .where(eq(registrations.bibNumber, parsed.data.bibNumber))
        .limit(1);

      if (reg) {
        await db.insert(resultCorrections).values({
          registrationId: reg.id,
          requestedNote: `${parsed.data.email}: ${parsed.data.note}`,
        });
      }
    }

    return NextResponse.json({
      ok: true,
      message:
        "Correction request logged. The timing team will review split logs and re-issue your certificate if updated.",
    });
  } catch (err) {
    console.error("Timing correction error:", err);
    return NextResponse.json({ error: "Unable to submit correction request." }, { status: 500 });
  }
}
