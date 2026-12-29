"use client";

import { use, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, Flag, Search, Trophy } from "lucide-react";
import { getEventBySlug } from "@/lib/catalog";
import {
  computeRaceRankings,
  formatDurationMs,
  formatPace,
  type RawTimingRow,
} from "@/lib/timing";

const SAMPLE_TIMING_ROWS: RawTimingRow[] = [
  { bibNumber: "21-1011", participantName: "Vikramaditya Singh", gender: "male", ageOnRaceDay: 26, distanceKm: 21.1, gunTimeMs: 4_812_000, netTimeMs: 4_804_000, status: "ok" },
  { bibNumber: "21-1024", participantName: "Ananya Chauhan", gender: "female", ageOnRaceDay: 29, distanceKm: 21.1, gunTimeMs: 5_210_000, netTimeMs: 5_198_000, status: "ok" },
  { bibNumber: "21-1042", participantName: "Aarav Negi", gender: "male", ageOnRaceDay: 31, distanceKm: 21.1, gunTimeMs: 6_288_000, netTimeMs: 6_268_000, status: "ok" },
  { bibNumber: "21-1055", participantName: "Meera Rawat", gender: "female", ageOnRaceDay: 34, distanceKm: 21.1, gunTimeMs: 6_435_000, netTimeMs: 6_410_000, status: "ok" },
  { bibNumber: "21-1088", participantName: "Col. Rajeshwar Thapa", gender: "male", ageOnRaceDay: 52, distanceKm: 21.1, gunTimeMs: 6_790_000, netTimeMs: 6_755_000, status: "ok" },
  { bibNumber: "21-1091", participantName: "Kabir Bisht", gender: "male", ageOnRaceDay: 41, distanceKm: 21.1, gunTimeMs: null, netTimeMs: null, status: "dnf" },
];

export default function EventResultsPage(props: { params: Promise<{ slug: string }> }) {
  const { slug } = use(props.params);
  const event = getEventBySlug(slug);

  const [query, setQuery] = useState("");
  const [genderFilter, setGenderFilter] = useState<"all" | "male" | "female">("all");
  const [ageGroupFilter, setAgeGroupFilter] = useState("all");

  const [corrBib, setCorrBib] = useState("");
  const [corrEmail, setCorrEmail] = useState("");
  const [corrNote, setCorrNote] = useState("");
  const [corrStatus, setCorrStatus] = useState<string | null>(null);

  const ranked = useMemo(() => computeRaceRankings(SAMPLE_TIMING_ROWS), []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ranked.filter((row) => {
      const matchQuery =
        !q ||
        row.participantName.toLowerCase().includes(q) ||
        row.bibNumber.toLowerCase().includes(q);
      const matchGender = genderFilter === "all" || row.gender === genderFilter;
      const matchAge = ageGroupFilter === "all" || row.ageGroupLabel === ageGroupFilter;
      return matchQuery && matchGender && matchAge;
    });
  }, [ranked, query, genderFilter, ageGroupFilter]);

  async function handleCorrection(e: React.FormEvent) {
    e.preventDefault();
    setCorrStatus(null);
    const res = await fetch("/api/timing/correction", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bibNumber: corrBib, email: corrEmail, note: corrNote }),
    });
    const data = (await res.json()) as { message?: string; error?: string };
    setCorrStatus(data.message ?? data.error ?? "Submitted.");
    if (res.ok) {
      setCorrBib("");
      setCorrEmail("");
      setCorrNote("");
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        href={`/events/${slug}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
        <span>Back to {event?.title ?? "Event"}</span>
      </Link>

      <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-[-0.025em] text-ink">
            Official Results &amp; Leaderboard
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            {event?.title ?? slug} · Auto-calculated gun time, net time, pace, gender &amp; age-group
            rankings.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 font-data text-xs text-accent">
          <Trophy className="h-4 w-4" strokeWidth={1.75} />
          <span>{ranked.filter((r) => r.status === "ok").length} OFFICIAL FINISHERS</span>
        </div>
      </div>

      {/* Filters */}
      <div className="mt-6 grid gap-3 rounded-2xl border border-hairline bg-surface p-4 sm:grid-cols-12">
        <div className="relative sm:col-span-6">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            strokeWidth={1.75}
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search runner name or BIB..."
            className="w-full rounded-lg border border-hairline bg-canvas py-2 pl-10 pr-3 text-sm text-ink focus:border-accent focus:outline-none"
          />
        </div>
        <select
          value={genderFilter}
          onChange={(e) => setGenderFilter(e.target.value as "all" | "male" | "female")}
          aria-label="Filter by gender"
          className="rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink sm:col-span-3"
        >
          <option value="all">All Genders</option>
          <option value="male">Male</option>
          <option value="female">Female</option>
        </select>
        <select
          value={ageGroupFilter}
          onChange={(e) => setAgeGroupFilter(e.target.value)}
          aria-label="Filter by age group"
          className="rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink sm:col-span-3"
        >
          <option value="all">All Age Groups</option>
          <option value="18–29">18–29</option>
          <option value="30–39">30–39</option>
          <option value="40–49">40–49</option>
          <option value="50+">50+</option>
        </select>
      </div>

      {/* Leaderboard Table */}
      <div className="mt-6 overflow-x-auto rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)]">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-hairline bg-subtle font-data text-[11px] uppercase tracking-wider text-ink-muted">
              <th className="px-4 py-3">Rank</th>
              <th className="px-4 py-3">BIB</th>
              <th className="px-4 py-3">Athlete</th>
              <th className="px-4 py-3">Group</th>
              <th className="px-4 py-3">Net Time</th>
              <th className="px-4 py-3">Pace</th>
              <th className="px-4 py-3 text-right">Certificate</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {filtered.map((row) => (
              <tr key={row.bibNumber} className="hover:bg-subtle/60">
                <td className="px-4 py-3.5 font-data text-xs font-bold text-ink">
                  {row.overallRank ? `#${row.overallRank}` : row.status.toUpperCase()}
                </td>
                <td className="px-4 py-3.5 font-data text-xs text-ink-muted">{row.bibNumber}</td>
                <td className="px-4 py-3.5 font-medium text-ink">{row.participantName}</td>
                <td className="px-4 py-3.5 font-data text-xs text-ink-muted">
                  {row.gender.toUpperCase()} · {row.ageGroupLabel}
                  {row.ageGroupRank ? ` (#${row.ageGroupRank})` : ""}
                </td>
                <td className="px-4 py-3.5 font-data text-xs font-semibold text-ink">
                  {formatDurationMs(row.netTimeMs)}
                </td>
                <td className="px-4 py-3.5 font-data text-xs text-ink-muted">
                  {formatPace(row.paceSecPerKm)}
                </td>
                <td className="px-4 py-3.5 text-right">
                  {row.status === "ok" ? (
                    <a
                      href={`/api/certificates/verify-${row.bibNumber}/pdf?name=${encodeURIComponent(
                        row.participantName
                      )}&bib=${encodeURIComponent(row.bibNumber)}&time=${encodeURIComponent(
                        formatDurationMs(row.netTimeMs)
                      )}&rank=${encodeURIComponent(`#${row.overallRank} OVERALL`)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-data text-xs font-semibold text-accent hover:underline"
                    >
                      <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span>PDF</span>
                    </a>
                  ) : (
                    <span className="font-data text-xs text-ink-muted">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Request Result Correction */}
      <form
        onSubmit={handleCorrection}
        className="mt-8 rounded-2xl border border-hairline bg-surface p-6 shadow-[var(--shadow-card)]"
      >
        <div className="flex items-center gap-2">
          <Flag className="h-4 w-4 text-accent" strokeWidth={1.75} />
          <h2 className="font-display text-lg font-bold text-ink">
            Spot a timing error? Request a correction
          </h2>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <input
            required
            value={corrBib}
            onChange={(e) => setCorrBib(e.target.value)}
            placeholder="Your BIB number (e.g. 21-1042)"
            className="rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 font-data text-sm text-ink focus:border-accent focus:outline-none"
          />
          <input
            type="email"
            required
            value={corrEmail}
            onChange={(e) => setCorrEmail(e.target.value)}
            placeholder="Registered email"
            className="rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
          />
        </div>
        <textarea
          required
          rows={2}
          value={corrNote}
          onChange={(e) => setCorrNote(e.target.value)}
          placeholder="Describe the split/time issue or paste your Strava activity link..."
          className="mt-3 w-full rounded-lg border border-hairline bg-canvas p-3 text-sm text-ink focus:border-accent focus:outline-none"
        />
        {corrStatus && (
          <p className="mt-3 rounded-lg bg-subtle px-3.5 py-2 text-xs text-ink">{corrStatus}</p>
        )}
        <button
          type="submit"
          className="mt-4 inline-flex h-10 items-center rounded-lg bg-ink px-5 text-sm font-semibold text-ink-inverse hover:opacity-90"
        >
          Submit Correction Request
        </button>
      </form>
    </div>
  );
}
