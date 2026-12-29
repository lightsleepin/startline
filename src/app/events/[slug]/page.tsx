import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  MapPin,
  Share2,
  ShieldCheck,
  Users,
} from "lucide-react";
import { getEventBySlug } from "@/lib/catalog";
import { formatInr } from "@/lib/pricing";
import { GpxRouteCard } from "@/components/gpx-route-card";

export async function generateMetadata(props: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await props.params;
  const event = getEventBySlug(slug);
  if (!event) return { title: "Event Not Found — Startline" };

  return {
    title: `${event.title} — Startline Dehradun`,
    description: event.description,
    openGraph: {
      title: event.title,
      description: `${event.scheduleMeta} · ${event.venueName}`,
      images: [`/api/og/event/${event.slug}`],
    },
  };
}

export default async function EventDetailPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const event = getEventBySlug(slug);
  if (!event) notFound();

  const totalRemaining = event.categories.reduce(
    (sum, c) => sum + Math.max(0, c.capacity - c.confirmedCount),
    0
  );
  const whatsappText = encodeURIComponent(
    `Join me for ${event.title} (${event.scheduleMeta}) in Dehradun on Startline!`
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="grid gap-10 lg:grid-cols-12">
        {/* Left Main Editorial Column */}
        <div className="lg:col-span-8">
          <figure className="m-0">
            <div className="overflow-hidden rounded-2xl border border-hairline bg-subtle">
              <img
                src={event.imageSrc}
                alt={event.imageAlt}
                className="aspect-[16/9] w-full object-cover"
              />
            </div>
            <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-2 font-data text-xs text-ink-muted">
              <span>
                {event.statusTag} · {event.scheduleMeta}
              </span>
              <span>{totalRemaining} SPOTS REMAINING</span>
            </figcaption>
          </figure>

          <h1 className="mt-6 font-display text-3xl font-extrabold tracking-[-0.03em] text-ink sm:text-4xl">
            {event.title}
          </h1>

          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-accent" strokeWidth={1.75} />
              <span>{event.scheduleMeta}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-accent" strokeWidth={1.75} />
              <span>{event.venueName}</span>
            </span>
            <Link
              href={`/o/${event.organizerSlug}`}
              className="inline-flex items-center gap-1.5 hover:text-accent"
            >
              <CheckCircle2 className="h-4 w-4 text-[var(--status-open)]" strokeWidth={1.75} />
              <span>{event.organizerName} (Verified)</span>
            </Link>
          </div>

          <section className="mt-8 border-t border-hairline pt-7">
            <h2 className="font-display text-xl font-bold text-ink">About this event</h2>
            <p className="mt-3 max-w-[68ch] text-base leading-relaxed text-ink-muted">
              {event.description}
            </p>
          </section>

          <section className="mt-8 border-t border-hairline pt-7">
            <h2 className="font-display text-xl font-bold text-ink">Categories &amp; Entry Fees</h2>
            <div className="mt-4 divide-y divide-hairline rounded-2xl border border-hairline bg-surface">
              {event.categories.map((cat) => {
                const remaining = Math.max(0, cat.capacity - cat.confirmedCount);
                const activePrice = cat.earlyBirdPricePaise ?? cat.pricePaise;
                return (
                  <div
                    key={cat.id}
                    className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="font-display text-base font-bold text-ink">{cat.name}</p>
                      <p className="mt-1 font-data text-xs text-ink-muted">
                        {cat.registrationMode === "team"
                          ? `TEAM OF ${cat.teamSizeMax}`
                          : "INDIVIDUAL"}{" "}
                        · {remaining} / {cat.capacity} SPOTS LEFT
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        {cat.earlyBirdPricePaise != null && (
                          <span className="mr-2 font-data text-xs text-ink-muted line-through">
                            {formatInr(cat.pricePaise)}
                          </span>
                        )}
                        <span className="font-data text-base font-bold text-ink">
                          {formatInr(activePrice)}
                        </span>
                      </div>
                      <Link
                        href={`/events/${event.slug}/register?category=${cat.id}`}
                        className="inline-flex h-9 items-center rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-hover"
                      >
                        Select
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {event.addons.length > 0 && (
            <section className="mt-8 border-t border-hairline pt-7">
              <h2 className="font-display text-xl font-bold text-ink">Optional Add-Ons</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {event.addons.map((addon) => (
                  <div
                    key={addon.id}
                    className="rounded-xl border border-hairline bg-surface p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-ink">{addon.name}</p>
                      <span className="font-data text-sm font-semibold text-ink">
                        {formatInr(addon.pricePaise)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-ink-muted">{addon.description}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="mt-8 border-t border-hairline pt-7">
            <h2 className="font-display text-xl font-bold text-ink">
              BIB Expo &amp; Check-In Details
            </h2>
            <p className="mt-2 text-sm text-ink-muted">
              <strong className="text-ink">{event.expoVenue}</strong> — {event.expoTimings}
            </p>
            <p className="mt-2 text-xs text-ink-muted">{event.venueAddress}</p>
          </section>

          {(event.sportCategory === "Marathons" ||
            event.sportCategory === "Run Clubs" ||
            event.sportCategory === "Cycling") && <GpxRouteCard eventTitle={event.title} />}
        </div>

        {/* Right Sticky Conversion Sidebar */}
        <aside className="lg:col-span-4">
          <div className="sticky top-24 rounded-2xl border border-hairline bg-surface p-6 shadow-[var(--shadow-card)]">
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-medium text-ink-muted">Entry starts at</span>
              <span className="font-data text-2xl font-bold text-ink">
                {event.pricePaise === 0 ? "Free" : formatInr(event.pricePaise)}
              </span>
            </div>

            <Link
              href={`/events/${event.slug}/register`}
              className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent px-5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
            >
              <span>{event.pricePaise === 0 ? "RSVP & Get QR Pass" : "Register & Get BIB"}</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </Link>

            <a
              href={`https://wa.me/?text=${whatsappText}`}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-hairline bg-canvas px-4 text-sm font-medium text-ink hover:bg-subtle"
            >
              <Share2 className="h-4 w-4 text-ink-muted" strokeWidth={1.75} />
              <span>Share on WhatsApp</span>
            </a>

            <Link
              href={`/events/${event.slug}/results`}
              className="mt-2.5 inline-flex h-10 w-full items-center justify-center rounded-lg border border-hairline bg-canvas px-4 text-sm font-medium text-ink hover:bg-subtle"
            >
              View Live Results &amp; Leaderboard
            </Link>

            {(event.sportCategory === "Pickleball" || event.sportCategory === "Badminton") && (
              <Link
                href={`/events/${event.slug}/brackets`}
                className="mt-2.5 inline-flex h-10 w-full items-center justify-center rounded-lg border border-hairline bg-canvas px-4 text-sm font-medium text-accent hover:bg-subtle"
              >
                View Live Tournament Draw
              </Link>
            )}

            <div className="mt-6 space-y-3 border-t border-hairline pt-5 text-xs text-ink-muted">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--status-open)]" strokeWidth={1.75} />
                <span>Razorpay UPI, Cards &amp; Net Banking · Auto GST Invoice</span>
              </div>
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 shrink-0 text-accent" strokeWidth={1.75} />
                <span>
                  {event.allowSelfTransfer
                    ? "Self-serve BIB transfer & category switch enabled before cutoff"
                    : "Non-transferable entry"}
                </span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
