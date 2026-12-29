import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { events, getDb, organizers, registrations } from "@/db";
import { getCurrentUser, isDbConfigured } from "@/lib/auth";
import { sha256Hex, timingSafeEqualStr } from "@/lib/crypto";

const OfflineSyncSchema = z.object({
  volunteerName: z.string().trim().min(1).max(80),
  scans: z
    .array(
      z.object({
        registrationCode: z.string().trim().min(4).max(24),
        scannedAtIso: z.string().datetime(),
        note: z.string().max(300).optional(),
      })
    )
    .min(1)
    .max(500),
});

/**
 * Idempotent offline BIB Expo check-in batch sync.
 * Uses 2 batched Neon queries (1 inArray SELECT + 1 batched CASE UPDATE) instead of 1+2N round-trips.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ eventId: string }> }
) {
  try {
    const { eventId } = await context.params;
    const body = await request.json();
    const parsed = OfflineSyncSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid sync payload." }, { status: 400 });
    }

    if (!isDbConfigured()) {
      if (process.env.NODE_ENV === "production") {
        return NextResponse.json({ error: "Database not configured." }, { status: 503 });
      }
      return NextResponse.json({
        ok: true,
        synced: parsed.data.scans.length,
        conflicts: [],
      });
    }

    const db = getDb();
    const [eventRow] = await db
      .select({
        id: events.id,
        volunteerPinHash: events.volunteerPinHash,
        ownerUserId: organizers.ownerUserId,
      })
      .from(events)
      .innerJoin(organizers, eq(events.organizerId, organizers.id))
      .where(eq(events.id, eventId))
      .limit(1);

    if (!eventRow) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }

    const user = await getCurrentUser();
    const isOwnerOrAdmin =
      Boolean(user) && (user!.id === eventRow.ownerUserId || user!.role === "admin");

    let hasValidPin = false;
    const pinHeader = request.headers.get("x-volunteer-pin");
    if (pinHeader && eventRow.volunteerPinHash) {
      const providedHash = await sha256Hex(pinHeader);
      hasValidPin = timingSafeEqualStr(eventRow.volunteerPinHash, providedHash);
    }

    if (!isOwnerOrAdmin && !hasValidPin) {
      return NextResponse.json(
        { error: "Organizer session or valid volunteer PIN required to sync check-ins." },
        { status: 403 }
      );
    }

    // Deduplicate scans by registration code (first scan timestamp wins)
    const scanMap = new Map<string, { scannedAtIso: string; note: string | null }>();
    for (const s of parsed.data.scans) {
      const code = s.registrationCode.toUpperCase();
      if (!scanMap.has(code)) {
        scanMap.set(code, { scannedAtIso: s.scannedAtIso, note: s.note ?? null });
      }
    }
    const codes = Array.from(scanMap.keys());

    // Batch 1: Single narrowed SELECT for all scanned codes
    const matched = await db
      .select({
        id: registrations.id,
        registrationCode: registrations.registrationCode,
        checkedInAt: registrations.checkedInAt,
        checkedInBy: registrations.checkedInBy,
      })
      .from(registrations)
      .where(
        and(
          eq(registrations.eventId, eventId),
          inArray(registrations.registrationCode, codes)
        )
      );

    const conflicts: {
      registrationCode: string;
      alreadyCheckedInAt: string;
      checkedInBy: string | null;
    }[] = [];
    const toUpdate: { id: string; scannedAtIso: string; note: string | null }[] = [];

    for (const reg of matched) {
      if (reg.checkedInAt) {
        conflicts.push({
          registrationCode: reg.registrationCode,
          alreadyCheckedInAt: reg.checkedInAt.toISOString(),
          checkedInBy: reg.checkedInBy,
        });
      } else {
        const scan = scanMap.get(reg.registrationCode);
        if (scan) toUpdate.push({ id: reg.id, ...scan });
      }
    }

    // Batch 2: Single CASE UPDATE for all non-conflicting registrations
    if (toUpdate.length > 0) {
      const ids = toUpdate.map((u) => u.id);
      const checkedInCases = sql.join(
        toUpdate.map((u) => sql`WHEN ${registrations.id} = ${u.id} THEN ${new Date(u.scannedAtIso)}::timestamptz`),
        sql` `
      );
      const noteCases = sql.join(
        toUpdate.map((u) => sql`WHEN ${registrations.id} = ${u.id} THEN ${u.note}`),
        sql` `
      );

      await db
        .update(registrations)
        .set({
          checkedInAt: sql`CASE ${checkedInCases} END`,
          checkedInBy: parsed.data.volunteerName,
          checkinNote: sql`CASE ${noteCases} END`,
        })
        .where(and(inArray(registrations.id, ids), isNull(registrations.checkedInAt)));
    }

    return NextResponse.json({ ok: true, synced: toUpdate.length, conflicts });
  } catch (err) {
    console.error("Expo sync error:", err);
    return NextResponse.json({ error: "Unable to sync check-ins." }, { status: 500 });
  }
}
