import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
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
 * Authorized via either Organizer/Admin session OR event volunteer PIN header (X-Volunteer-Pin).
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

    let synced = 0;
    const conflicts: {
      registrationCode: string;
      alreadyCheckedInAt: string;
      checkedInBy: string | null;
    }[] = [];

    for (const scan of parsed.data.scans) {
      const [reg] = await db
        .select()
        .from(registrations)
        .where(
          and(
            eq(registrations.eventId, eventId),
            eq(registrations.registrationCode, scan.registrationCode.toUpperCase())
          )
        )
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
