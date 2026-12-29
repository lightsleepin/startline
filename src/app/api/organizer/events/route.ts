import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import {
  auditLogs,
  cities,
  eventAddons,
  eventCategories,
  events,
  getDb,
  organizers,
} from "@/db";
import { canOrganizerPublishEvent, getCurrentUser, isDbConfigured } from "@/lib/auth";

const CreateEventSchema = z.object({
  organizerId: z.string().uuid().optional(),
  citySlug: z.string().default("dehradun"),
  title: z.string().trim().min(3).max(160),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/),
  sportType: z.enum([
    "running",
    "run_club",
    "cycling",
    "trek",
    "pickleball",
    "badminton",
    "turf_cricket",
    "turf_football",
    "triathlon",
    "other",
  ]),
  format: z.enum(["race", "club_meetup", "tournament", "workshop"]),
  startAt: z.string().datetime(),
  registrationClosesAt: z.string().datetime(),
  transferCutoffAt: z.string().datetime().optional(),
  allowSelfTransfer: z.boolean().default(true),
  allowWaitlist: z.boolean().default(true),
  venueName: z.string().trim().min(2).max(160),
  description: z.string().trim().max(4000).optional(),
  publishNow: z.boolean().default(false),
  categories: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        distanceKm: z.number().nonnegative().optional(),
        registrationMode: z.enum(["individual", "team"]).default("individual"),
        teamSizeMin: z.number().int().min(1).default(1),
        teamSizeMax: z.number().int().min(1).default(1),
        pricePaise: z.number().int().min(0),
        earlyBirdPricePaise: z.number().int().min(0).optional(),
        earlyBirdEndsAt: z.string().datetime().optional(),
        capacity: z.number().int().min(1).max(50000),
      })
    )
    .min(1),
  addons: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        pricePaise: z.number().int().min(0),
        capacity: z.number().int().min(1).optional(),
        showAtExpo: z.boolean().default(true),
      })
    )
    .default([]),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = CreateEventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid event payload." },
        { status: 400 }
      );
    }

    const hasPaidCategory =
      parsed.data.categories.some((c) => c.pricePaise > 0) ||
      parsed.data.addons.some((a) => a.pricePaise > 0);

    if (!isDbConfigured()) {
      const kycCheck = canOrganizerPublishEvent({
        kycStatus: hasPaidCategory ? "pending" : "unverified",
        hasPaidCategory,
      });
      return NextResponse.json({
        ok: true,
        slug: parsed.data.slug,
        status: parsed.data.publishNow && kycCheck.allowed ? "published" : "draft",
        kycNotice: kycCheck.reason,
      });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const db = getDb();
    const [org] = await db
      .select({ id: organizers.id, kycStatus: organizers.kycStatus })
      .from(organizers)
      .where(eq(organizers.ownerUserId, user.id))
      .limit(1);

    if (!org) {
      return NextResponse.json(
        { error: "Create your organizer profile before publishing an event." },
        { status: 400 }
      );
    }

    let status: "draft" | "published" = "draft";
    if (parsed.data.publishNow) {
      const guard = canOrganizerPublishEvent({
        kycStatus: org.kycStatus,
        hasPaidCategory,
      });
      if (!guard.allowed) {
        return NextResponse.json({ error: guard.reason }, { status: 403 });
      }
      status = "published";
    }

    const [city] = await db
      .select({ id: cities.id })
      .from(cities)
      .where(eq(cities.slug, parsed.data.citySlug))
      .limit(1);
    if (!city) {
      return NextResponse.json({ error: "Invalid city." }, { status: 400 });
    }

    const [createdEvent] = await db
      .insert(events)
      .values({
        organizerId: org.id,
        cityId: city.id,
        slug: parsed.data.slug,
        title: parsed.data.title,
        description: parsed.data.description ?? null,
        sportType: parsed.data.sportType,
        format: parsed.data.format,
        status,
        startAt: new Date(parsed.data.startAt),
        registrationClosesAt: new Date(parsed.data.registrationClosesAt),
        transferCutoffAt: parsed.data.transferCutoffAt
          ? new Date(parsed.data.transferCutoffAt)
          : null,
        allowSelfTransfer: parsed.data.allowSelfTransfer,
        allowWaitlist: parsed.data.allowWaitlist,
        venueName: parsed.data.venueName,
      })
      .returning({ id: events.id, slug: events.slug });

    await db.insert(eventCategories).values(
      parsed.data.categories.map((cat, idx) => ({
        eventId: createdEvent.id,
        name: cat.name,
        distanceKm: cat.distanceKm != null ? String(cat.distanceKm) : null,
        registrationMode: cat.registrationMode,
        teamSizeMin: cat.teamSizeMin,
        teamSizeMax: cat.teamSizeMax,
        pricePaise: cat.pricePaise,
        earlyBirdPricePaise: cat.earlyBirdPricePaise ?? null,
        earlyBirdEndsAt: cat.earlyBirdEndsAt ? new Date(cat.earlyBirdEndsAt) : null,
        capacity: cat.capacity,
        displayOrder: idx,
      }))
    );

    if (parsed.data.addons.length > 0) {
      await db.insert(eventAddons).values(
        parsed.data.addons.map((addon) => ({
          eventId: createdEvent.id,
          name: addon.name,
          pricePaise: addon.pricePaise,
          capacity: addon.capacity ?? null,
          showAtExpo: addon.showAtExpo,
        }))
      );
    }

    await db.insert(auditLogs).values({
      actorUserId: user.id,
      action: "event.created",
      entityType: "event",
      entityId: createdEvent.id,
      metaJson: { slug: createdEvent.slug, status, hasPaidCategory },
    });

    return NextResponse.json({ ok: true, eventId: createdEvent.id, slug: createdEvent.slug, status });
  } catch (err) {
    console.error("Create event error:", err);
    return NextResponse.json({ error: "Unable to create event." }, { status: 500 });
  }
}
