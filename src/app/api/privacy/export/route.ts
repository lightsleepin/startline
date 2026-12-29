import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, registrations, users } from "@/db";
import { getCurrentUser, isDbConfigured } from "@/lib/auth";

/**
 * DPDPA 2023 Right to Access / Data Export (compact JSON, explicit non-secret columns).
 */
export async function GET() {
  if (!isDbConfigured()) {
    return NextResponse.json(
      {
        exportedAt: new Date().toISOString(),
        compliance: "India DPDPA 2023",
        user: { email: "dev@startline.in", name: "Startline Dev User" },
        registrations: [],
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const sessionUser = await getCurrentUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Sign in to export your personal data." }, { status: 401 });
  }

  const db = getDb();
  const [user] = await db
    .select({
      id: users.id,
      email: users.email,
      phone: users.phone,
      name: users.name,
      role: users.role,
      profileJson: users.profileJson,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, sessionUser.id))
    .limit(1);

  const userRegs = await db
    .select({
      registrationCode: registrations.registrationCode,
      eventId: registrations.eventId,
      categoryId: registrations.categoryId,
      participantName: registrations.participantName,
      participantEmail: registrations.participantEmail,
      participantPhone: registrations.participantPhone,
      tshirtSize: registrations.tshirtSize,
      bibNumber: registrations.bibNumber,
      status: registrations.status,
      createdAt: registrations.createdAt,
    })
    .from(registrations)
    .where(eq(registrations.userId, sessionUser.id))
    .limit(500);

  return new NextResponse(
    JSON.stringify({
      exportedAt: new Date().toISOString(),
      compliance: "India DPDPA 2023",
      user,
      registrations: userRegs,
    }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": 'attachment; filename="startline-personal-data-export.json"',
        "Cache-Control": "private, no-store",
      },
    }
  );
}
