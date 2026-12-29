"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import { formatInr } from "@/lib/pricing";
import { cn } from "@/lib/cn";
import type { DiscoveryEventCard } from "@/lib/sample-fixtures";

const SPORT_TABS = [
  "All",
  "Run Clubs",
  "Marathons",
  "Cycling",
  "Pickleball",
  "Badminton",
] as const;

type SportTab = (typeof SPORT_TABS)[number];

interface WeekendDiscoveryProps {
  events: DiscoveryEventCard[];
}

export function WeekendDiscovery({ events }: WeekendDiscoveryProps) {
  const [activeTab, setActiveTab] = useState<SportTab>("All");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return events.filter((event) => {
      const matchesTab = activeTab === "All" || event.sportCategory === activeTab;
      const matchesQuery =
        !q ||
        event.title.toLowerCase().includes(q) ||
        event.organizerName.toLowerCase().includes(q) ||
        event.venueName.toLowerCase().includes(q) ||
        event.sportCategory.toLowerCase().includes(q);
      return matchesTab && matchesQuery;
    });
  }, [events, activeTab, query]);

  return (
    <>
      {/* Hero Section — Locked v3 Editorial Layout */}
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 lg:px-8 lg:pb-20 lg:pt-16">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-5">
            <h1 className="font-display text-4xl font-extrabold leading-[1.06] tracking-[-0.03em] text-ink [text-wrap:balance] sm:text-5xl lg:text-[3.35rem]">
              Where Dehradun Lines Up.
            </h1>

            <p className="mt-5 max-w-[44ch] text-base leading-relaxed text-ink-muted sm:text-[1.0625rem]">
              Timed races, Sunday run clubs, cycling rides &amp; local tournaments — instant UPI
              booking and QR passes.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const el = document.getElementById("weekend");
                el?.scrollIntoView({ behavior: "smooth" });
              }}
              className="mt-8 flex items-center rounded-xl border border-hairline bg-surface p-1.5 shadow-[var(--shadow-search)] focus-within:border-accent"
            >
              <Search
                className="ml-3 h-4 w-4 shrink-0 text-ink-muted"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search events, clubs, or sports..."
                aria-label="Search events, clubs, or sports in Dehradun"
                className="w-full bg-transparent px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:outline-none"
              />
              <button
                type="submit"
                className="shrink-0 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
              >
                Explore
              </button>
            </form>

            <div id="verify" className="mt-4">
              <Link
                href="/verify"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-accent transition-colors hover:text-accent-hover hover:underline"
              >
                <span>Lost your ticket? Find your QR pass</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <figure className="m-0">
              <div className="overflow-hidden rounded-2xl border border-hairline bg-subtle">
                <img
                  src="/images/hero-dehradun-run.webp"
                  alt="Dehradun runners jogging along a sunlit tree-lined morning road"
                  width={800}
                  height={450}
                  fetchPriority="high"
                  decoding="async"
                  className="aspect-[16/10] w-full object-cover"
                />
              </div>
              <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-2 px-0.5 font-data text-xs tracking-wide">
                <span className="text-ink-muted">
                  FEATURED · DOON VALLEY 10K · SUN 6:00 AM
                </span>
                <Link
                  href="/events/dehradun-foothills-half-marathon"
                  className="inline-flex items-center gap-1 font-medium text-accent hover:text-accent-hover"
                >
                  <span>14 SPOTS LEFT · ₹499</span>
                  <ArrowRight className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                </Link>
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* This Weekend in Dehradun — Unobstructed Editorial Cards */}
      <section id="weekend" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-ink sm:text-[1.75rem]">
            This Weekend in Dehradun
          </h2>
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveTab("All");
              }}
              className="self-start text-sm font-medium text-accent hover:text-accent-hover sm:self-auto"
            >
              Clear filters
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Filter Dehradun events by sport"
          className="mt-5 flex gap-6 overflow-x-auto border-b border-hairline"
        >
          {SPORT_TABS.map((tab) => {
            const isActive = tab === activeTab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab)}
                className={cn(
                  "relative shrink-0 pb-3 text-sm font-medium transition-colors",
                  isActive
                    ? "text-accent after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-accent"
                    : "text-ink-muted hover:text-ink"
                )}
              >
                {tab}
              </button>
            );
          })}
        </div>

        {filtered.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-hairline bg-surface px-6 py-12 text-center">
            <p className="font-display text-lg font-semibold text-ink">
              No {activeTab === "All" ? "" : `${activeTab.toLowerCase()} `}events listed yet for
              this filter.
            </p>
            <p className="mt-2 text-sm text-ink-muted">
              Hosting a weekly {activeTab.toLowerCase()} meetup or tournament in Dehradun? Publish
              it free on Startline.
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveTab("All");
                setQuery("");
              }}
              className="mt-5 inline-flex h-9 items-center rounded-lg border border-hairline bg-subtle px-4 text-sm font-medium text-ink transition-colors hover:bg-canvas"
            >
              Show all Dehradun events
            </button>
          </div>
        ) : (
          <div className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((event) => (
              <Link
                key={event.id}
                href={`/events/${event.slug}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="overflow-hidden border-b border-hairline bg-subtle">
                  <img
                    src={event.imageSrc}
                    alt={event.imageAlt}
                    width={800}
                    height={450}
                    loading="lazy"
                    decoding="async"
                    className="aspect-[16/10] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-data text-[11px] font-medium tracking-wide">
                    <span
                      className={cn(
                        event.statusTone === "accent" && "text-accent",
                        event.statusTone === "open" && "text-[var(--status-open)]",
                        event.statusTone === "neutral" && "text-ink-muted"
                      )}
                    >
                      {event.statusTag}
                    </span>
                    <span aria-hidden="true" className="text-ink-muted">
                      ·
                    </span>
                    <span className="text-ink-muted">{event.scheduleMeta}</span>
                  </div>

                  <h3 className="mt-2 font-display text-lg font-bold tracking-[-0.015em] text-ink group-hover:text-accent">
                    {event.title}
                  </h3>

                  <p className="mt-1 text-sm text-ink-muted">
                    {event.detailsMeta} · {event.organizerName}
                  </p>

                  <div className="mt-5 flex items-center justify-between border-t border-hairline pt-4">
                    <span className="text-xs font-medium text-ink-muted">{event.venueName}</span>
                    <span className="font-data text-sm font-semibold text-ink">
                      {event.pricePaise === 0 ? "Free" : `From ${formatInr(event.pricePaise)}`}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
