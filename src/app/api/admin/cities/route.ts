import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { auditLogs, cities, getDb } from "@/db";
import { getCurrentUser, isDbConfigured } from "@/lib/auth";

const ToggleCitySchema = z.object({
  slug: z.string().trim().min(2),
  isActive: z.boolean(),
  isFeatured: z.boolean().optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = ToggleCitySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid city update payload." }, { status: 400 });
    }

    if (!isDbConfigured()) {
      if (process.env.NODE_ENV === "production") {
        return NextResponse.json({ error: "Database not configured." }, { status: 503 });
      }
      return NextResponse.json({
        ok: true,
        slug: parsed.data.slug,
        isActive: parsed.data.isActive,
      });
    }

    const user = await getCurrentUser();
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    }

    const db = getDb();
    await db
      .update(cities)
      .set({
        isActive: parsed.data.isActive,
        ...(parsed.data.isFeatured !== undefined ? { isFeatured: parsed.data.isFeatured } : {}),
      })
      .where(eq(cities.slug, parsed.data.slug));

    await db.insert(auditLogs).values({
      actorUserId: user.id,
      action: "admin.city_toggled",
      entityType: "city",
      entityId: parsed.data.slug,
      metaJson: { isActive: parsed.data.isActive },
    });

    return NextResponse.json({ ok: true, slug: parsed.data.slug, isActive: parsed.data.isActive });
  } catch (err) {
    console.error("Admin city toggle error:", err);
    return NextResponse.json({ error: "Unable to update city status." }, { status: 500 });
  }
}
