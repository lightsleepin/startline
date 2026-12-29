import { NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { getDb, otpTokens, users } from "@/db";
import { createSessionCookie, devOtpStore, isDbConfigured } from "@/lib/auth";
import { sha256Hex, timingSafeEqualStr } from "@/lib/crypto";

const VerifyOtpSchema = z.object({
  email: z.string().trim().email().transform((v) => v.toLowerCase()),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code."),
  role: z.enum(["runner", "organizer"]).default("runner"),
  name: z.string().trim().min(1).max(120).optional(),
  purpose: z.enum(["login", "runner_hub", "transfer_verify"]).default("login"),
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
    const parsed = VerifyOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid verification code." },
        { status: 400 }
      );
    }

    const { email, code, role, name, purpose } = parsed.data;
    const ip =
      request.headers.get("cf-connecting-ip") ??
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      undefined;
    const ua = request.headers.get("user-agent") ?? undefined;
    const providedHash = await sha256Hex(code);

    if (!isDbConfigured()) {
      // Strictly verify hashed OTP even in local dev mode (never accept arbitrary 6-digit codes)
      const key = `${email}:${purpose}`;
      const record = devOtpStore.get(key);
      if (!record || record.expiresAt <= Date.now()) {
        return NextResponse.json(
          { error: "Verification code expired or not found. Please request a new code." },
          { status: 401 }
        );
      }
      if (record.attempts >= 5) {
        return NextResponse.json(
          { error: "Too many incorrect attempts. Please request a fresh code." },
          { status: 429 }
        );
      }
      if (!timingSafeEqualStr(record.codeHash, providedHash)) {
        record.attempts += 1;
        return NextResponse.json({ error: "Incorrect verification code." }, { status: 401 });
      }
      devOtpStore.delete(key);
      await createSessionCookie("dev-user", ip, ua);
      return NextResponse.json({
        ok: true,
        user: { id: "dev-user", email, name: name ?? email.split("@")[0], role },
      });
    }

    const db = getDb();
    const [tokenRow] = await db
      .select({
        id: otpTokens.id,
        codeHash: otpTokens.codeHash,
        attempts: otpTokens.attempts,
      })
      .from(otpTokens)
      .where(
        and(
          eq(otpTokens.identifier, email),
          eq(otpTokens.purpose, purpose),
          isNull(otpTokens.consumedAt),
          gt(otpTokens.expiresAt, new Date())
        )
      )
      .orderBy(desc(otpTokens.createdAt))
      .limit(1);

    if (!tokenRow) {
      return NextResponse.json(
        { error: "Verification code expired or not found. Please request a new code." },
        { status: 401 }
      );
    }

    if (tokenRow.attempts >= 5) {
      return NextResponse.json(
        { error: "Too many incorrect attempts. Please request a fresh code." },
        { status: 429 }
      );
    }

    if (!timingSafeEqualStr(tokenRow.codeHash, providedHash)) {
      await db
        .update(otpTokens)
        .set({ attempts: tokenRow.attempts + 1 })
        .where(eq(otpTokens.id, tokenRow.id));
      return NextResponse.json({ error: "Incorrect verification code." }, { status: 401 });
    }

    await db
      .update(otpTokens)
      .set({ consumedAt: new Date() })
      .where(eq(otpTokens.id, tokenRow.id));

    let [user] = await db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        role: users.role,
      })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (!user) {
      const [created] = await db
        .insert(users)
        .values({
          email,
          name: name ?? email.split("@")[0],
          role,
        })
        .returning({
          id: users.id,
          email: users.email,
          name: users.name,
          role: users.role,
        });
      user = created;
    }

    await createSessionCookie(user.id, ip, ua);

    return NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });
  } catch (err) {
    console.error("OTP verify error:", err);
    return NextResponse.json({ error: "Unable to verify code." }, { status: 500 });
  }
}
