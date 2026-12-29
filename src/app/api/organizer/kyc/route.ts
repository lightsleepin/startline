import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { auditLogs, cities, getDb, organizers } from "@/db";
import { getCurrentUser, isDbConfigured } from "@/lib/auth";
import { encryptAesGcm } from "@/lib/crypto";
import { kycMachine } from "@/lib/state-machines";

const KycSubmitSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, "Slug must contain lowercase letters, numbers, and hyphens only."),
  type: z.enum(["race_organizer", "run_club", "venue", "college", "community"]),
  citySlug: z.string().default("dehradun"),
  gstin: z.string().trim().max(20).optional(),
  panNumber: z.string().trim().regex(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/, "Enter a valid 10-character PAN."),
  bankAccountNumber: z.string().trim().min(8).max(20),
  bankIfsc: z.string().trim().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Enter a valid 11-character IFSC."),
  supportEmail: z.string().trim().email(),
  supportPhone: z.string().trim().min(10).max(15),
  bio: z.string().trim().max(600).optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = KycSubmitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid KYC submission." },
        { status: 400 }
      );
    }

    if (!isDbConfigured()) {
      return NextResponse.json({
        ok: true,
        kycStatus: "pending",
        message: "KYC submitted (dev mode). Admin approval unlocks paid ticket payouts.",
      });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const db = getDb();
    const [existingOrg] = await db
      .select({ id: organizers.id, kycStatus: organizers.kycStatus })
      .from(organizers)
      .where(eq(organizers.ownerUserId, user.id))
      .limit(1);

    if (existingOrg) {
      if (existingOrg.kycStatus === "suspended") {
        return NextResponse.json(
          { error: "Your organizer account is suspended. Contact support." },
          { status: 403 }
        );
      }
      if (!kycMachine.canTransition(existingOrg.kycStatus, "pending")) {
        return NextResponse.json(
          {
            error: `Organizer profile in "${existingOrg.kycStatus}" state cannot submit new KYC.`,
          },
          { status: 409 }
        );
      }
    }

    const [city] = await db
      .select({ id: cities.id })
      .from(cities)
      .where(eq(cities.slug, parsed.data.citySlug))
      .limit(1);

    if (!city) {
      return NextResponse.json({ error: "Selected city is not available." }, { status: 400 });
    }

    const encryptionSecret = process.env.DATA_ENCRYPTION_KEY ?? process.env.SESSION_SECRET;
    if (!encryptionSecret || encryptionSecret.includes("replace-with")) {
      return NextResponse.json(
        { error: "Server encryption key is not configured." },
        { status: 503 }
      );
    }

    const serializedBank = await encryptAesGcm(
      JSON.stringify({
        pan: parsed.data.panNumber,
        accountLast4: parsed.data.bankAccountNumber.slice(-4),
        ifsc: parsed.data.bankIfsc,
      }),
      encryptionSecret
    );

    const [org] = await db
      .insert(organizers)
      .values({
        ownerUserId: user.id,
        slug: parsed.data.slug,
        name: parsed.data.name,
        type: parsed.data.type,
        cityId: city.id,
        kycStatus: "pending",
        gstin: parsed.data.gstin || null,
        bankDetailsEncrypted: serializedBank,
        supportEmail: parsed.data.supportEmail,
        supportPhone: parsed.data.supportPhone,
        bio: parsed.data.bio || null,
      })
      .returning({
        id: organizers.id,
        slug: organizers.slug,
        kycStatus: organizers.kycStatus,
      });

    await db.insert(auditLogs).values({
      actorUserId: user.id,
      action: "organizer.kyc_submitted",
      entityType: "organizer",
      entityId: org.id,
      metaJson: { slug: org.slug, citySlug: parsed.data.citySlug },
    });

    return NextResponse.json({ ok: true, organizerId: org.id, kycStatus: org.kycStatus });
  } catch (err) {
    console.error("Organizer KYC error:", err);
    return NextResponse.json({ error: "Unable to submit organizer KYC." }, { status: 500 });
  }
}
