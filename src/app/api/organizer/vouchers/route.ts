import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { coupons, events, getDb, organizers } from "@/db";
import { getCurrentUser, isDbConfigured } from "@/lib/auth";
import { generateVoucherBatch } from "@/lib/csv";

const VoucherBatchSchema = z.object({
  eventId: z.string().uuid().optional(),
  prefix: z.string().trim().min(2).max(10),
  batchLabel: z.string().trim().min(2).max(80),
  count: z.number().int().min(1).max(500),
  discountType: z.enum(["percent", "flat_paise"]).default("percent"),
  value: z.number().int().min(1),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = VoucherBatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid voucher batch request." },
        { status: 400 }
      );
    }

    const codes = generateVoucherBatch({
      prefix: parsed.data.prefix,
      count: parsed.data.count,
    });

    if (isDbConfigured() || process.env.NODE_ENV === "production") {
      const user = await getCurrentUser();
      if (!user || (user.role !== "organizer" && user.role !== "admin")) {
        return NextResponse.json({ error: "Organizer authentication required." }, { status: 403 });
      }
      if (!parsed.data.eventId) {
        return NextResponse.json({ error: "eventId is required." }, { status: 400 });
      }

      const db = getDb();
      const [eventRow] = await db
        .select({ ownerUserId: organizers.ownerUserId })
        .from(events)
        .innerJoin(organizers, eq(events.organizerId, organizers.id))
        .where(eq(events.id, parsed.data.eventId))
        .limit(1);

      if (!eventRow) {
        return NextResponse.json({ error: "Event not found." }, { status: 404 });
      }
      if (eventRow.ownerUserId !== user.id && user.role !== "admin") {
        return NextResponse.json(
          { error: "You do not have permission to generate vouchers for this event." },
          { status: 403 }
        );
      }

      await db.insert(coupons).values(
        codes.map((code) => ({
          eventId: parsed.data.eventId!,
          code,
          batchLabel: parsed.data.batchLabel,
          discountType: parsed.data.discountType,
          value: parsed.data.value,
          maxUses: 1,
        }))
      );
    }

    return NextResponse.json({
      ok: true,
      batchLabel: parsed.data.batchLabel,
      count: codes.length,
      codes,
    });
  } catch (err) {
    console.error("Voucher batch error:", err);
    return NextResponse.json({ error: "Unable to generate vouchers." }, { status: 500 });
  }
}
