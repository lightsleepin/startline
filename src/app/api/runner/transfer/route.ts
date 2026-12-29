import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { events, getDb, registrations, registrationTransfers } from "@/db";
import { getCurrentUser, isDbConfigured } from "@/lib/auth";
import { escapeHtml, generateRegistrationCode, signQrPass } from "@/lib/crypto";
import { sendEmail } from "@/lib/email";
import { registrationMachine } from "@/lib/state-machines";

const TransferSchema = z.object({
  registrationCode: z.string().trim().min(4).max(24),
  transferType: z.enum(["bib_transfer", "category_switch"]),
  newParticipantName: z.string().trim().min(2).max(120).optional(),
  newParticipantEmail: z.string().trim().email().transform((v) => v.toLowerCase()).optional(),
  newCategoryId: z.string().uuid().optional(),
});

/**
 * Self-serve BIB transfer & category switch with strict owner authentication
 * and instant old-QR HMAC revocation.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = TransferSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid transfer request." }, { status: 400 });
    }

    const qrSecret = process.env.QR_HMAC_SECRET ?? "dev-startline-qr-secret";

    if (!isDbConfigured()) {
      if (process.env.NODE_ENV === "production") {
        return NextResponse.json({ error: "Database not configured." }, { status: 503 });
      }
      const newCode = generateRegistrationCode("SL");
      const newQrHmac = await signQrPass(qrSecret, {
        registrationCode: newCode,
        eventId: "dev-foothills-half",
        categoryId: parsed.data.newCategoryId ?? "cat-hm-10k",
      });
      return NextResponse.json({
        ok: true,
        oldCodeRevoked: parsed.data.registrationCode,
        newRegistrationCode: newCode,
        newQrHmac,
        message: "Transfer complete. Previous QR pass has been permanently revoked.",
      });
    }

    // Strict authentication required before modifying any registration
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Sign in with your registered email OTP before transferring a pass." },
        { status: 401 }
      );
    }

    const db = getDb();
    const rows = await db
      .select({
        regId: registrations.id,
        userId: registrations.userId,
        eventId: registrations.eventId,
        categoryId: registrations.categoryId,
        registrationCode: registrations.registrationCode,
        status: registrations.status,
        participantName: registrations.participantName,
        participantEmail: registrations.participantEmail,
        qrHmac: registrations.qrHmac,
        checkedInAt: registrations.checkedInAt,
        eventTitle: events.title,
        allowSelfTransfer: events.allowSelfTransfer,
        transferCutoffAt: events.transferCutoffAt,
      })
      .from(registrations)
      .innerJoin(events, eq(registrations.eventId, events.id))
      .where(eq(registrations.registrationCode, parsed.data.registrationCode.toUpperCase()))
      .limit(1);

    if (rows.length === 0) {
      return NextResponse.json({ error: "Registration not found." }, { status: 404 });
    }

    const row = rows[0];
    const isOwner =
      row.userId === user.id ||
      row.participantEmail.toLowerCase() === user.email.toLowerCase() ||
      user.role === "admin";
    if (!isOwner) {
      return NextResponse.json(
        { error: "You are not authorized to transfer this registration." },
        { status: 403 }
      );
    }

    if (!registrationMachine.canTransition(row.status, "transferred")) {
      return NextResponse.json(
        {
          error: `Registration in "${row.status}" state cannot be transferred.`,
        },
        { status: 409 }
      );
    }

    if (!row.allowSelfTransfer) {
      return NextResponse.json({ error: "Transfers are disabled for this event." }, { status: 403 });
    }
    if (row.transferCutoffAt && new Date() > row.transferCutoffAt) {
      return NextResponse.json({ error: "Transfer cutoff window has passed." }, { status: 403 });
    }
    if (row.checkedInAt) {
      return NextResponse.json(
        { error: "Cannot transfer a registration after kit check-in." },
        { status: 409 }
      );
    }

    const newCode = generateRegistrationCode("SL");
    const targetCategoryId = parsed.data.newCategoryId ?? row.categoryId;
    const newQrHmac = await signQrPass(qrSecret, {
      registrationCode: newCode,
      eventId: row.eventId,
      categoryId: targetCategoryId,
    });

    await db
      .update(registrations)
      .set({
        registrationCode: newCode,
        categoryId: targetCategoryId,
        participantName: parsed.data.newParticipantName ?? row.participantName,
        participantEmail: parsed.data.newParticipantEmail ?? row.participantEmail,
        qrHmac: newQrHmac,
      })
      .where(eq(registrations.id, row.regId));

    await db.insert(registrationTransfers).values({
      registrationId: row.regId,
      transferType: parsed.data.transferType,
      fromJson: {
        code: row.registrationCode,
        email: row.participantEmail,
        categoryId: row.categoryId,
      },
      toJson: {
        code: newCode,
        email: parsed.data.newParticipantEmail ?? row.participantEmail,
        categoryId: targetCategoryId,
      },
      oldQrHmacRevoked: row.qrHmac,
    });

    const safeEventTitle = escapeHtml(row.eventTitle);
    await sendEmail({
      to: [
        row.participantEmail,
        ...(parsed.data.newParticipantEmail ? [parsed.data.newParticipantEmail] : []),
      ],
      subject: `Startline Pass Updated — New Code ${newCode}`,
      html: `<p>Your registration for <strong>${safeEventTitle}</strong> has been updated. Previous code ${escapeHtml(row.registrationCode)} is now revoked. New code: <strong>${escapeHtml(newCode)}</strong>.</p>`,
    }).catch(() => {});

    return NextResponse.json({ ok: true, newRegistrationCode: newCode });
  } catch (err) {
    console.error("Transfer error:", err);
    return NextResponse.json({ error: "Unable to complete transfer." }, { status: 500 });
  }
}
