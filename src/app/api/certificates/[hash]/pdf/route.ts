import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { certificates, eventCategories, events, getDb, registrations, timingResults } from "@/db";
import { isDbConfigured } from "@/lib/auth";
import { sanitizeFilename } from "@/lib/crypto";
import { generateCertificatePdf } from "@/lib/certificate";
import { formatIstEventDate } from "@/lib/time";
import { formatDurationMs } from "@/lib/timing";

export async function GET(
  _request: Request,
  context: { params: Promise<{ hash: string }> }
) {
  const { hash } = await context.params;
  const safeHash = sanitizeFilename(hash);

  if (isDbConfigured() || process.env.NODE_ENV === "production") {
    const db = getDb();
    const rows = await db
      .select({
        verifyHash: certificates.verifyHash,
        participantName: registrations.participantName,
        bibNumber: registrations.bibNumber,
        registrationCode: registrations.registrationCode,
        eventTitle: events.title,
        eventStartAt: events.startAt,
        categoryName: eventCategories.name,
        netTimeMs: timingResults.netTimeMs,
        overallRank: timingResults.overallRank,
      })
      .from(certificates)
      .innerJoin(registrations, eq(certificates.registrationId, registrations.id))
      .innerJoin(events, eq(registrations.eventId, events.id))
      .innerJoin(eventCategories, eq(registrations.categoryId, eventCategories.id))
      .leftJoin(timingResults, eq(timingResults.registrationId, registrations.id))
      .where(eq(certificates.verifyHash, hash))
      .limit(1);

    if (rows.length === 0) {
      return NextResponse.json({ error: "Certificate not found." }, { status: 404 });
    }

    const row = rows[0];
    const pdfBytes = await generateCertificatePdf({
      participantName: row.participantName,
      eventName: row.eventTitle,
      categoryName: row.categoryName,
      bibNumber: row.bibNumber ?? row.registrationCode,
      finishTime: formatDurationMs(row.netTimeMs ?? null),
      overallRank: row.overallRank ? `#${row.overallRank} OVERALL` : "FINISHER",
      eventDateIst: formatIstEventDate(row.eventStartAt),
      city: "Dehradun",
      verifyHash: row.verifyHash,
    });

    return new Response(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="startline-certificate-${safeHash}.pdf"`,
        "Cache-Control": "public, max-age=3600",
      },
    });
  }

  // Local non-production preview fixture (never accepts untrusted query-param forgery)
  const pdfBytes = await generateCertificatePdf({
    participantName: "Aarav Negi",
    eventName: "Dehradun Foothills Half Marathon",
    categoryName: "21.1K Half Marathon",
    bibNumber: "21-1042",
    finishTime: "01:44:28",
    overallRank: "#18 OVERALL",
    eventDateIst: "24 JAN 2027",
    city: "Dehradun",
    verifyHash: safeHash,
  });

  return new Response(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="startline-certificate-${safeHash}.pdf"`,
      "Cache-Control": "public, max-age=3600",
    },
  });
}
