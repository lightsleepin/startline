import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { events, getDb, registrations, registrationTransfers } from "@/db";
import { getCurrentUser, isDbConfigured } from "@/lib/auth";
import { escapeHtml, generateRegistrationCode, signQrPass } from "@/lib/crypto";
import { sendEmail } from "@/lib/email";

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
      .select({ reg: registrations, event: events })
      .from(registrations)
      .innerJoin(events, eq(registrations.eventId, events.id))
      .where(eq(registrations.registrationCode, parsed.data.registrationCode.toUpperCase()))
      .limit(1);

    if (rows.length === 0) {
      return NextResponse.json({ error: "Registration not found." }, { status: 404 });
    }

    const { reg, event } = rows[0];
    const isOwner =
      reg.userId === user.id ||
      reg.participantEmail.toLowerCase() === user.email.toLowerCase() ||
      user.role === "admin";
    if (!isOwner) {
      return NextResponse.json(
        { error: "You are not authorized to transfer this registration." },
        { status: 403 }
      );
    }

    if (!event.allowSelfTransfer) {
      return NextResponse.json({ error: "Transfers are disabled for this event." }, { status: 403 });
    }
    if (event.transferCutoffAt && new Date() > event.transferCutoffAt) {
      return NextResponse.json({ error: "Transfer cutoff window has passed." }, { status: 403 });
    }
    if (reg.checkedInAt) {
      return NextResponse.json(
        { error: "Cannot transfer a registration after kit check-in." },
        { status: 409 }
      );
    }

    const newCode = generateRegistrationCode("SL");
    const targetCategoryId = parsed.data.newCategoryId ?? reg.categoryId;
    const newQrHmac = await signQrPass(qrSecret, {
      registrationCode: newCode,
      eventId: reg.eventId,
      categoryId: targetCategoryId,
    });

    await db
      .update(registrations)
      .set({
        registrationCode: newCode,
        categoryId: targetCategoryId,
        participantName: parsed.data.newParticipantName ?? reg.participantName,
        participantEmail: parsed.data.newParticipantEmail ?? reg.participantEmail,
        qrHmac: newQrHmac,
      })
      .where(eq(registrations.id, reg.id));

    await db.insert(registrationTransfers).values({
      registrationId: reg.id,
      transferType: parsed.data.transferType,
      fromJson: {
        code: reg.registrationCode,
        email: reg.participantEmail,
        categoryId: reg.categoryId,
      },
      toJson: {
        code: newCode,
        email: parsed.data.newParticipantEmail ?? reg.participantEmail,
        categoryId: targetCategoryId,
      },
      oldQrHmacRevoked: reg.qrHmac,
    });

    const safeEventTitle = escapeHtml(event.title);
    await sendEmail({
      to: [
        reg.participantEmail,
        ...(parsed.data.newParticipantEmail ? [parsed.data.newParticipantEmail] : []),
      ],
      subject: `Startline Pass Updated — New Code ${newCode}`,
      html: `<p>Your registration for <strong>${safeEventTitle}</strong> has been updated. Previous code ${escapeHtml(reg.registrationCode)} is now revoked. New code: <strong>${escapeHtml(newCode)}</strong>.</p>`,
    }).catch(() => {});

    return NextResponse.json({ ok: true, newRegistrationCode: newCode });
  } catch (err) {
    console.error("Transfer error:", err);
    return NextResponse.json({ error: "Unable to complete transfer." }, { status: 500 });
  }
}
