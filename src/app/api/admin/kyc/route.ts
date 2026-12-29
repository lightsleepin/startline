import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { auditLogs, getDb, organizers } from "@/db";
import { getCurrentUser, isDbConfigured } from "@/lib/auth";
import { kycMachine } from "@/lib/state-machines";

const AdminKycActionSchema = z.object({
  organizerId: z.string().uuid(),
  decision: z.enum(["verified", "suspended", "unverified"]),
  reason: z.string().trim().max(400).optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = AdminKycActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid KYC decision payload." }, { status: 400 });
    }

    if (!isDbConfigured()) {
      if (process.env.NODE_ENV === "production") {
        return NextResponse.json({ error: "Database not configured." }, { status: 503 });
      }
      return NextResponse.json({
        ok: true,
        organizerId: parsed.data.organizerId,
        kycStatus: parsed.data.decision,
      });
    }

    const user = await getCurrentUser();
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }

    const db = getDb();
    const [existing] = await db
      .select({ id: organizers.id, kycStatus: organizers.kycStatus })
      .from(organizers)
      .where(eq(organizers.id, parsed.data.organizerId))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Organizer not found." }, { status: 404 });
    }

    if (
      existing.kycStatus !== parsed.data.decision &&
      !kycMachine.canTransition(existing.kycStatus, parsed.data.decision)
    ) {
      return NextResponse.json(
        {
          error: `Invalid KYC transition from "${existing.kycStatus}" to "${parsed.data.decision}".`,
        },
        { status: 409 }
      );
    }

    await db
      .update(organizers)
      .set({
        kycStatus: parsed.data.decision,
        kycRejectionReason: parsed.data.reason ?? null,
        updatedAt: new Date(),
      })
      .where(eq(organizers.id, parsed.data.organizerId));

    await db.insert(auditLogs).values({
      actorUserId: user.id,
      action: `admin.kyc_${parsed.data.decision}`,
      entityType: "organizer",
      entityId: parsed.data.organizerId,
      metaJson: {
        fromStatus: existing.kycStatus,
        toStatus: parsed.data.decision,
        reason: parsed.data.reason ?? null,
      },
    });

    return NextResponse.json({ ok: true, kycStatus: parsed.data.decision });
  } catch (err) {
    console.error("Admin KYC decision error:", err);
    return NextResponse.json({ error: "Unable to update organizer KYC." }, { status: 500 });
  }
}
