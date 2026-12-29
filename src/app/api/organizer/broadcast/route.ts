import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, isDbConfigured } from "@/lib/auth";
import { escapeHtml } from "@/lib/crypto";
import { sendEmail } from "@/lib/email";
import { checkRateLimit } from "@/lib/turnstile";

const BroadcastSchema = z.object({
  eventTitle: z.string().trim().min(2).max(160),
  subject: z.string().trim().min(3).max(160),
  message: z.string().trim().min(5).max(2000),
  recipientEmails: z.array(z.string().email()).max(500).default([]),
});

export async function POST(request: Request) {
  try {
    if (isDbConfigured() || process.env.NODE_ENV === "production") {
      const user = await getCurrentUser();
      if (!user || (user.role !== "organizer" && user.role !== "admin")) {
        return NextResponse.json(
          { error: "Organizer authentication is required to send event broadcasts." },
          { status: 403 }
        );
      }
      const limit = await checkRateLimit({
        key: `broadcast:${user.id}`,
        limit: 5,
        windowMs: 60 * 60 * 1000,
      });
      if (!limit.allowed) {
        return NextResponse.json(
          { error: "Broadcast rate limit reached. Try again in an hour." },
          { status: 429 }
        );
      }
    }

    const body = await request.json();
    const parsed = BroadcastSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid broadcast payload." }, { status: 400 });
    }

    const { eventTitle, subject, message, recipientEmails } = parsed.data;
    if (recipientEmails.length > 0) {
      const safeHtml = escapeHtml(message).replace(/\n/g, "<br/>");
      await sendEmail({
        to: recipientEmails,
        subject: `[${eventTitle}] ${subject}`,
        html: `<p>${safeHtml}</p>`,
        text: message,
      });
    }

    const whatsappFormatted = `*${eventTitle} — Update*\n*${subject}*\n\n${message}\n\n— Sent via Startline`;

    return NextResponse.json({
      ok: true,
      recipientCount: recipientEmails.length,
      whatsappFormatted,
    });
  } catch (err) {
    console.error("Broadcast error:", err);
    return NextResponse.json({ error: "Unable to send broadcast." }, { status: 500 });
  }
}
