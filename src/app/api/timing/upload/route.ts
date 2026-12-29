import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, isDbConfigured } from "@/lib/auth";
import { computeRaceRankings, type RawTimingRow } from "@/lib/timing";

const UploadTimingSchema = z.object({
  csvText: z.string().min(10).max(500_000),
});

function parseTimeToMs(value: string): number | null {
  const clean = value.trim();
  if (!clean) return null;
  if (/^\d+$/.test(clean)) return Number(clean);
  const parts = clean.split(":").map(Number);
  if (parts.some((n) => Number.isNaN(n))) return null;
  if (parts.length === 3) return (parts[0] * 3600 + parts[1] * 60 + parts[2]) * 1000;
  if (parts.length === 2) return (parts[0] * 60 + parts[1]) * 1000;
  return null;
}

export async function POST(request: Request) {
  try {
    if (isDbConfigured() || process.env.NODE_ENV === "production") {
      const user = await getCurrentUser();
      if (!user || (user.role !== "organizer" && user.role !== "admin")) {
        return NextResponse.json({ error: "Organizer authentication required." }, { status: 403 });
      }
    }
    const body = await request.json();
    const parsed = UploadTimingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Provide valid timing CSV data." }, { status: 400 });
    }

    const lines = parsed.data.csvText
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length < 2) {
      return NextResponse.json({ error: "Timing CSV must include a header and at least one row." }, { status: 400 });
    }

    const rawRows: RawTimingRow[] = [];
    for (let i = 1; i < lines.length; i++) {
      const [bib, name, genderRaw, ageRaw, distRaw, gunRaw, netRaw, statusRaw] = lines[i]
        .split(",")
        .map((c) => c.trim());
      if (!bib || !name) continue;
      const g = genderRaw?.toLowerCase() === "female" ? "female" : genderRaw?.toLowerCase() === "male" ? "male" : "other";
      const st =
        statusRaw?.toLowerCase() === "dnf"
          ? "dnf"
          : statusRaw?.toLowerCase() === "dq"
            ? "dq"
            : statusRaw?.toLowerCase() === "dns"
              ? "dns"
              : "ok";
      rawRows.push({
        bibNumber: bib,
        participantName: name,
        gender: g,
        ageOnRaceDay: Number(ageRaw) || 25,
        distanceKm: Number(distRaw) || 10,
        gunTimeMs: parseTimeToMs(gunRaw ?? ""),
        netTimeMs: parseTimeToMs(netRaw ?? ""),
        status: st,
      });
    }

    const ranked = computeRaceRankings(rawRows);
    return NextResponse.json({ ok: true, count: ranked.length, results: ranked });
  } catch (err) {
    console.error("Timing upload error:", err);
    return NextResponse.json({ error: "Unable to process timing CSV." }, { status: 500 });
  }
}
