import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { auditLogs, getDb, registrations, users } from "@/db";
import { clearSessionCookie, getCurrentUser, isDbConfigured } from "@/lib/auth";

/**
 * DPDPA 2023 Right to Erasure:
 * Anonymizes PII across users and registrations while strictly preserving
 * financial orders and GST invoice numbers for statutory Indian tax compliance.
 */
export async function POST() {
  if (!isDbConfigured()) {
    await clearSessionCookie();
    return NextResponse.json({
      ok: true,
      message: "Personal data anonymized (dev mode). Statutory GST order records preserved.",
    });
  }

  const sessionUser = await getCurrentUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const db = getDb();
  const anonymizedEmail = `deleted+${sessionUser.id.slice(0, 8)}@anonymized.startline.local`;

  await db
    .update(users)
    .set({
      name: "Deleted User",
      email: anonymizedEmail,
      phone: null,
      avatarUrl: null,
      profileJson: {},
      anonymizedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(users.id, sessionUser.id));

  await db
    .update(registrations)
    .set({
      participantName: "Deleted User",
      participantEmail: anonymizedEmail,
      participantPhone: "0000000000",
      dob: null,
      emergencyContact: null,
      customAnswersJson: {},
    })
    .where(eq(registrations.userId, sessionUser.id));

  await db.insert(auditLogs).values({
    actorUserId: sessionUser.id,
    action: "privacy.dpdpa_erasure",
    entityType: "user",
    entityId: sessionUser.id,
    metaJson: { preservedGstOrders: true },
  });

  await clearSessionCookie();

  return NextResponse.json({
    ok: true,
    message: "Your personal information has been anonymized per DPDPA 2023.",
  });
}
