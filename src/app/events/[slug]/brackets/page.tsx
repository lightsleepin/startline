"use client";

import { use, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Trophy } from "lucide-react";
import { getEventBySlug } from "@/lib/catalog";
import { generateKnockoutBracket, recordMatchWinner } from "@/lib/brackets";
import { cn } from "@/lib/cn";

const SAMPLE_DOON_PAIRS = [
  "Riya / Siddharth",
  "Aarav / Kabir",
  "Meera / Dev",
  "Nikhil / Tanya",
  "Rohan / Ishaan",
  "Priya / Aditi",
  "Vikram / Arjun",
  "Neha / Kunal",
];

export default function EventBracketsPage(props: { params: Promise<{ slug: string }> }) {
  const { slug } = use(props.params);
  const event = getEventBySlug(slug);

  const [rounds, setRounds] = useState(() => generateKnockoutBracket(SAMPLE_DOON_PAIRS));
  const champion = rounds[rounds.length - 1]?.matches[0]?.winner ?? null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        href={`/events/${slug}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
        <span>Back to {event?.title ?? "Tournament"}</span>
      </Link>

      <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-[-0.025em] text-ink">
            Live Tournament Draw &amp; Court Schedule
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            {event?.title ?? slug} · Click any player or pair to advance a match winner live.
          </p>
        </div>
        {champion && (
          <div className="inline-flex items-center gap-2 rounded-xl border border-accent/30 bg-accent-tint px-4 py-2 font-data text-xs font-bold text-accent">
            <Trophy className="h-4 w-4" strokeWidth={2} />
            <span>CHAMPION: {champion.toUpperCase()}</span>
          </div>
        )}
      </div>

      <div className="mt-8 grid gap-6 overflow-x-auto pb-4 md:grid-cols-3">
        {rounds.map((round, rIdx) => (
          <div key={round.name} className="space-y-4">
            <h2 className="border-b border-hairline pb-2 font-data text-xs font-semibold uppercase tracking-wider text-ink-muted">
              {round.name}
            </h2>
            <div className="space-y-4">
              {round.matches.map((match, mIdx) => (
                <div
                  key={match.id}
                  className="rounded-xl border border-hairline bg-surface p-4 shadow-[var(--shadow-card)]"
                >
                  <div className="flex items-center justify-between font-data text-[10px] text-ink-muted">
                    <span>{match.court.toUpperCase()}</span>
                    <span>{match.score ?? "SCHEDULED"}</span>
                  </div>
                  <div className="mt-2.5 space-y-1.5">
                    {[match.playerA, match.playerB].map((player, slotIdx) => {
                      const isWinner = Boolean(player && match.winner === player);
                      return (
                        <button
                          key={slotIdx}
                          type="button"
                          disabled={!player}
                          onClick={() =>
                            player &&
                            setRounds((prev) => recordMatchWinner(prev, rIdx, mIdx, player))
                          }
                          className={cn(
                            "flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                            isWinner
                              ? "border-accent bg-accent-tint font-semibold text-accent"
                              : player
                                ? "border-hairline bg-canvas text-ink hover:border-accent"
                                : "border-hairline/60 bg-subtle text-ink-muted"
                          )}
                        >
                          <span>{player ?? "TBD"}</span>
                          {isWinner && (
                            <span className="font-data text-[10px] uppercase">WIN</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
