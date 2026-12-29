import { cookies } from "next/headers";
import { eq, and, gt } from "drizzle-orm";
import { getDb, sessions, users } from "@/db";
import { sha256Hex } from "./crypto";

export const SESSION_COOKIE_NAME = "startline_session";
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

// Local non-production fallback OTP store (never used in production)
export const devOtpStore = new Map<
  string,
  { codeHash: string; expiresAt: number; attempts: number }
>();

export function isDbConfigured(): boolean {
  const url = process.env.DATABASE_URL;
  return Boolean(url && !url.includes("ep-example"));
}

export function generateOtpCode(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(100_000 + (arr[0] % 900_000));
}

export function generateSessionToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: "runner" | "organizer" | "admin";
  phone: string | null;
}

export async function createSessionCookie(userId: string, ipAddress?: string, userAgent?: string) {
  const token = generateSessionToken();
  const tokenHash = await sha256Hex(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  if (isDbConfigured()) {
    const db = getDb();
    await db.insert(sessions).values({
      userId,
      tokenHash,
      expiresAt,
      ipAddress: ipAddress ?? null,
      userAgent: userAgent ?? null,
    });
  }

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });

  return { expiresAt };
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token && isDbConfigured()) {
    const db = getDb();
    const tokenHash = await sha256Hex(token);
    await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token || !isDbConfigured()) return null;

  const db = getDb();
  const tokenHash = await sha256Hex(token);
  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      phone: users.phone,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, new Date())))
    .limit(1);

  return rows[0] ?? null;
}

/**
 * Guard enforcing KYC verification before accepting paid bookings.
 * Free community run clubs & free meetups can publish immediately.
 */
export function canOrganizerPublishEvent(params: {
  kycStatus: "unverified" | "pending" | "verified" | "suspended";
  hasPaidCategory: boolean;
}): { allowed: boolean; reason?: string } {
  if (params.kycStatus === "suspended") {
    return { allowed: false, reason: "Organizer account is suspended." };
  }
  if (params.hasPaidCategory && params.kycStatus !== "verified") {
    return {
      allowed: false,
      reason:
        "Complete KYC verification (PAN + Bank Details) and await Admin approval before publishing paid events. Free run clubs can publish immediately.",
    };
  }
  return { allowed: true };
}
