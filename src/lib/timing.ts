export interface RawTimingRow {
  bibNumber: string;
  participantName: string;
  gender: "male" | "female" | "other";
  ageOnRaceDay: number;
  distanceKm: number;
  gunTimeMs: number | null;
  netTimeMs: number | null;
  status: "ok" | "dnf" | "dq" | "dns";
}

export interface RankedTimingRow extends RawTimingRow {
  paceSecPerKm: number | null;
  ageGroupLabel: string;
  overallRank: number | null;
  genderRank: number | null;
  ageGroupRank: number | null;
}

export function getAgeGroupLabel(age: number): string {
  if (age < 18) return "U18";
  if (age <= 29) return "18–29";
  if (age <= 39) return "30–39";
  if (age <= 49) return "40–49";
  return "50+";
}

export function formatDurationMs(ms: number | null): string {
  if (ms == null || ms < 0) return "—";
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function formatPace(secPerKm: number | null): string {
  if (secPerKm == null || secPerKm <= 0) return "—";
  const mins = Math.floor(secPerKm / 60);
  const secs = Math.round(secPerKm % 60);
  return `${mins}:${String(secs).padStart(2, "0")} /km`;
}

/**
 * Computes overall, gender, and age-group rankings sorted by netTimeMs.
 * DNF, DQ, and DNS entries are preserved in output with null ranks.
 */
export function computeRaceRankings(rows: RawTimingRow[]): RankedTimingRow[] {
  const finishers = rows
    .filter((r) => r.status === "ok" && r.netTimeMs != null && r.netTimeMs > 0)
    .sort((a, b) => (a.netTimeMs ?? Infinity) - (b.netTimeMs ?? Infinity));

  const overallMap = new Map<string, number>();
  const genderCounters = new Map<string, number>();
  const genderMap = new Map<string, number>();
  const ageGroupCounters = new Map<string, number>();
  const ageGroupMap = new Map<string, number>();

  finishers.forEach((row, idx) => {
    overallMap.set(row.bibNumber, idx + 1);

    const gCount = (genderCounters.get(row.gender) ?? 0) + 1;
    genderCounters.set(row.gender, gCount);
    genderMap.set(row.bibNumber, gCount);

    const agKey = `${row.gender}:${getAgeGroupLabel(row.ageOnRaceDay)}`;
    const agCount = (ageGroupCounters.get(agKey) ?? 0) + 1;
    ageGroupCounters.set(agKey, agCount);
    ageGroupMap.set(row.bibNumber, agCount);
  });

  return rows.map((row) => {
    const isOk = row.status === "ok" && row.netTimeMs != null && row.netTimeMs > 0;
    const paceSecPerKm =
      isOk && row.distanceKm > 0 ? Math.round(row.netTimeMs! / 1000 / row.distanceKm) : null;

    return {
      ...row,
      paceSecPerKm,
      ageGroupLabel: getAgeGroupLabel(row.ageOnRaceDay),
      overallRank: isOk ? (overallMap.get(row.bibNumber) ?? null) : null,
      genderRank: isOk ? (genderMap.get(row.bibNumber) ?? null) : null,
      ageGroupRank: isOk ? (ageGroupMap.get(row.bibNumber) ?? null) : null,
    };
  });
}
