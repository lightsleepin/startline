import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { getDb, otpTokens } from "@/db";
import { devOtpStore, generateOtpCode, isDbConfigured } from "@/lib/auth";
import { sha256Hex } from "@/lib/crypto";
import { sendEmail } from "@/lib/email";
import { checkRateLimit, verifyTurnstileToken } from "@/lib/turnstile";

const RequestOtpSchema = z.object({
  email: z.string().trim().email().transform((v) => v.toLowerCase()),
  purpose: z.enum(["login", "runner_hub", "transfer_verify"]).default("login"),
  turnstileToken: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    if (!isDbConfigured() && process.env.NODE_ENV === "production") {
      return NextResponse.json(
        { error: "Authentication database is not configured." },
        { status: 503 }
      );
    }

    const body = await request.json();
    const parsed = RequestOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const ip =
      request.headers.get("cf-connecting-ip") ??
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      "local";

    const turnstile = await verifyTurnstileToken(parsed.data.turnstileToken, ip);
    if (!turnstile.success) {
      return NextResponse.json({ error: turnstile.error }, { status: 403 });
    }

    const emailLimit = await checkRateLimit({
      key: `otp:email:${parsed.data.email}`,
      limit: 3,
      windowMs: 15 * 60 * 1000,
    });
    if (!emailLimit.allowed) {
      return NextResponse.json(
        { error: "Too many OTP requests for this email. Please wait 15 minutes." },
        { status: 429 }
      );
    }

    const ipLimit = await checkRateLimit({
      key: `otp:ip:${ip}`,
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: "Too many requests from this network. Please try again shortly." },
        { status: 429 }
      );
    }

    const code = generateOtpCode();
    const codeHash = await sha256Hex(code);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    if (isDbConfigured()) {
      const db = getDb();
      // Invalidate any prior unused OTPs for this identifier & purpose
      await db
        .update(otpTokens)
        .set({ consumedAt: new Date() })
        .where(
          and(
            eq(otpTokens.identifier, parsed.data.email),
            eq(otpTokens.purpose, parsed.data.purpose),
            isNull(otpTokens.consumedAt)
          )
        );

      await db.insert(otpTokens).values({
        identifier: parsed.data.email,
        codeHash,
        purpose: parsed.data.purpose,
        expiresAt,
      });
    } else {
      devOtpStore.set(`${parsed.data.email}:${parsed.data.purpose}`, {
        codeHash,
        expiresAt: expiresAt.getTime(),
        attempts: 0,
      });
    }

    await sendEmail({
      to: parsed.data.email,
      subject: `Your Startline verification code: ${code}`,
      html: `<p>Your Startline one-time verification code is <strong>${code}</strong>. It expires in 5 minutes.</p>`,
      text: `Your Startline one-time verification code is ${code}. It expires in 5 minutes.`,
    });

    return NextResponse.json({
      ok: true,
      expiresInSeconds: 300,
      devPreviewCode:
        process.env.NODE_ENV !== "production" && !process.env.RESEND_API_KEY ? code : undefined,
    });
  } catch (err) {
    console.error("OTP request error:", err);
    return NextResponse.json(
      { error: "Unable to send verification code. Please try again." },
      { status: 500 }
    );
  }
}
