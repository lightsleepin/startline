import { NextResponse } from "next/server";
import { z } from "zod";
import { sendEmail } from "@/lib/email";

const BroadcastSchema = z.object({
  eventTitle: z.string().trim().min(2),
  subject: z.string().trim().min(3).max(160),
  message: z.string().trim().min(5).max(2000),
  recipientEmails: z.array(z.string().email()).default([]),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = BroadcastSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid broadcast payload." }, { status: 400 });
    }

    const { eventTitle, subject, message, recipientEmails } = parsed.data;
    if (recipientEmails.length > 0) {
      await sendEmail({
        to: recipientEmails,
        subject: `[${eventTitle}] ${subject}`,
        html: `<p>${message.replace(/\n/g, "<br/>")}</p>`,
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
