import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, MapPin, Share2 } from "lucide-react";
import { FULL_EVENTS_CATALOG } from "@/lib/catalog";
import { formatInr } from "@/lib/pricing";

const ORGANIZER_PROFILES: Record<
  string,
  {
    name: string;
    city: string;
    type: string;
    verified: boolean;
    bio: string;
    eventsDelivered: number;
    totalParticipants: string;
    responseSla: string;
  }
> = {
  "doon-runners-club": {
    name: "Doon Runners Club",
    city: "Dehradun, Uttarakhand",
    type: "Community Run Club",
    verified: true,
    bio: "Dehradun's Sunday morning social running community. Weekly 5K & 10K pace groups along Rajpur Road with IST attendance streaks and post-run coffee.",
    eventsDelivered: 42,
    totalParticipants: "1,850+",
    responseSla: "< 2 hrs",
  },
  "himalayan-striders": {
    name: "Himalayan Striders",
    city: "Dehradun, Uttarakhand",
    type: "Timed Race Organizer",
    verified: true,
    bio: "Road marathons, foothill trail races, and chip-timed endurance events across Dehradun, Mussoorie, and Rishikesh.",
    eventsDelivered: 14,
    totalParticipants: "6,400+",
    responseSla: "< 4 hrs",
  },
  "doon-sports-arena": {
    name: "Doon Sports Arena",
    city: "Dehradun, Uttarakhand",
    type: "Sports Venue & Tournament Host",
    verified: true,
    bio: "Dedicated outdoor pickleball, badminton, and turf tournament venue in Vasant Vihar, hosting weekend ladders and knockout cups.",
    eventsDelivered: 28,
    totalParticipants: "1,120+",
    responseSla: "< 2 hrs",
  },
};

export async function generateMetadata(props: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await props.params;
  const org = ORGANIZER_PROFILES[slug];
  if (!org) return { title: "Organizer Not Found — Startline" };
  return {
    title: `${org.name} — Startline Dehradun`,
    description: org.bio,
  };
}

export default async function OrganizerMicrositePage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const org = ORGANIZER_PROFILES[slug];
  if (!org) notFound();

  const orgEvents = FULL_EVENTS_CATALOG.filter((e) => e.organizerSlug === slug);

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-hairline bg-surface p-7 shadow-[var(--shadow-card)] sm:p-9">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <div className="inline-flex items-center gap-1.5 font-data text-xs font-medium text-[var(--status-open)]">
              <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
              <span>VERIFIED {org.type.toUpperCase()}</span>
            </div>
            <h1 className="mt-2 font-display text-3xl font-extrabold tracking-[-0.03em] text-ink">
              {org.name}
            </h1>
            <p className="mt-1.5 inline-flex items-center gap-1.5 text-sm text-ink-muted">
              <MapPin className="h-4 w-4 text-accent" strokeWidth={1.75} />
              <span>{org.city}</span>
            </p>
          </div>

          <a
            href={`https://wa.me/?text=${encodeURIComponent(
              `Check out upcoming Dehradun events hosted by ${org.name} on Startline!`
            )}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center gap-1.5 self-start rounded-lg border border-hairline bg-canvas px-3.5 text-xs font-semibold text-ink hover:bg-subtle"
          >
            <Share2 className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.75} />
            <span>Share Profile</span>
          </a>
        </div>

        <p className="mt-4 max-w-[65ch] text-base leading-relaxed text-ink-muted">{org.bio}</p>

        <dl className="mt-7 grid grid-cols-3 gap-4 border-t border-hairline pt-6 font-data">
          <div>
            <dt className="text-[11px] text-ink-muted">EVENTS HOSTED</dt>
            <dd className="mt-1 text-xl font-bold text-ink">{org.eventsDelivered}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-ink-muted">ATHLETES</dt>
            <dd className="mt-1 text-xl font-bold text-ink">{org.totalParticipants}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-ink-muted">TYPICAL REPLY</dt>
            <dd className="mt-1 text-xl font-bold text-accent">{org.responseSla}</dd>
          </div>
        </dl>
      </div>

      <section className="mt-10">
        <h2 className="font-display text-xl font-bold text-ink">
          Upcoming Events by {org.name}
        </h2>
        <div className="mt-5 grid gap-6 sm:grid-cols-2">
          {orgEvents.map((event) => (
            <Link
              key={event.id}
              href={`/events/${event.slug}`}
              className="group overflow-hidden rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] transition-transform duration-200 hover:-translate-y-0.5"
            >
              <div className="overflow-hidden border-b border-hairline bg-subtle">
                <img
                  src={event.imageSrc}
                  alt={event.imageAlt}
                  className="aspect-[16/10] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                />
              </div>
              <div className="p-5">
                <p className="font-data text-[11px] text-ink-muted">
                  {event.statusTag} · {event.scheduleMeta}
                </p>
                <h3 className="mt-1.5 font-display text-lg font-bold text-ink group-hover:text-accent">
                  {event.title}
                </h3>
                <div className="mt-4 flex items-center justify-between border-t border-hairline pt-3">
                  <span className="text-xs text-ink-muted">{event.venueName}</span>
                  <span className="font-data text-sm font-semibold text-ink">
                    {event.pricePaise === 0 ? "Free" : `From ${formatInr(event.pricePaise)}`}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
