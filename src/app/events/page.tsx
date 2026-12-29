import Link from "next/link";
import { FULL_EVENTS_CATALOG } from "@/lib/catalog";
import { formatInr } from "@/lib/pricing";
import { cn } from "@/lib/cn";

export const metadata = {
  title: "All Dehradun Sports Events & Races — Startline",
  description: "Browse marathons, weekly run clubs, cycling rides, and local tournaments in Dehradun.",
};

export default function EventsDirectoryPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-[-0.025em] text-ink sm:text-4xl">
            Dehradun Events &amp; Races
          </h1>
          <p className="mt-2 max-w-xl text-sm text-ink-muted">
            Every published marathon, Sunday run club, and local tournament in Dehradun—verified
            organizers, instant QR passes, and transparent INR pricing.
          </p>
        </div>
        <Link
          href="/dashboard/organizer"
          className="inline-flex h-10 items-center self-start rounded-lg bg-ink px-4 text-sm font-semibold text-ink-inverse hover:opacity-90 sm:self-auto"
        >
          List an Event
        </Link>
      </div>

      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {FULL_EVENTS_CATALOG.map((event) => (
          <Link
            key={event.id}
            href={`/events/${event.slug}`}
            className="group flex flex-col overflow-hidden rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] transition-transform duration-200 hover:-translate-y-0.5"
          >
            <div className="overflow-hidden border-b border-hairline bg-subtle">
              <img
                src={event.imageSrc}
                alt={event.imageAlt}
                className="aspect-[16/10] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />
            </div>

            <div className="flex flex-1 flex-col p-5">
              <div className="flex flex-wrap items-center gap-x-2 font-data text-[11px] font-medium tracking-wide">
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

              <h2 className="mt-2 font-display text-lg font-bold tracking-[-0.015em] text-ink group-hover:text-accent">
                {event.title}
              </h2>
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
    </div>
  );
}
