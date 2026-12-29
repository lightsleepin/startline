import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getDb, registrations } from "@/db";
import { isDbConfigured } from "@/lib/auth";

const OfflineSyncSchema = z.object({
  volunteerName: z.string().trim().min(1),
  scans: z
    .array(
      z.object({
        registrationCode: z.string().trim().min(4),
        scannedAtIso: z.string().datetime(),
        note: z.string().optional(),
      })
    )
    .min(1),
});

/**
 * Idempotent offline BIB Expo check-in batch sync.
 * Detects duplicate scans across multiple volunteer devices without overwriting first check-in.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = OfflineSyncSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid sync payload." }, { status: 400 });
    }

    if (!isDbConfigured()) {
      return NextResponse.json({
        ok: true,
        synced: parsed.data.scans.length,
        conflicts: [],
      });
    }

    const db = getDb();
    let synced = 0;
    const conflicts: { registrationCode: string; alreadyCheckedInAt: string; checkedInBy: string | null }[] = [];

    for (const scan of parsed.data.scans) {
      const [reg] = await db
        .select()
        .from(registrations)
        .where(eq(registrations.registrationCode, scan.registrationCode.toUpperCase()))
        .limit(1);

      if (!reg) continue;
      if (reg.checkedInAt) {
        conflicts.push({
          registrationCode: reg.registrationCode,
          alreadyCheckedInAt: reg.checkedInAt.toISOString(),
          checkedInBy: reg.checkedInBy,
        });
        continue;
      }

      await db
        .update(registrations)
        .set({
          checkedInAt: new Date(scan.scannedAtIso),
          checkedInBy: parsed.data.volunteerName,
          checkinNote: scan.note ?? null,
        })
        .where(eq(registrations.id, reg.id));
      synced++;
    }

    return NextResponse.json({ ok: true, synced, conflicts });
  } catch (err) {
    console.error("Expo sync error:", err);
    return NextResponse.json({ error: "Unable to sync check-ins." }, { status: 500 });
  }
}
