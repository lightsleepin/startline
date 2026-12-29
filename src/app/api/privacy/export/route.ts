import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, registrations, users } from "@/db";
import { getCurrentUser, isDbConfigured } from "@/lib/auth";

/**
 * DPDPA 2023 Right to Access / Data Export (JSON).
 */
export async function GET() {
  if (!isDbConfigured()) {
    return NextResponse.json({
      exportedAt: new Date().toISOString(),
      compliance: "India DPDPA 2023",
      user: { email: "dev@startline.in", name: "Startline Dev User" },
      registrations: [],
    });
  }

  const sessionUser = await getCurrentUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Sign in to export your personal data." }, { status: 401 });
  }

  const db = getDb();
  const [user] = await db.select().from(users).where(eq(users.id, sessionUser.id)).limit(1);
  const userRegs = await db
    .select()
    .from(registrations)
    .where(eq(registrations.userId, sessionUser.id));

  return new NextResponse(
    JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        compliance: "India DPDPA 2023",
        user,
        registrations: userRegs,
      },
      null,
      2
    ),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": 'attachment; filename="startline-personal-data-export.json"',
      },
    }
  );
}
