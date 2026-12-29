import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Flame, MapPin, Users } from "lucide-react";
import { getClubBySlug } from "@/lib/catalog";

export default async function ClubDetailPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const club = getClubBySlug(slug);
  if (!club) notFound();

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <figure className="m-0">
        <div className="overflow-hidden rounded-2xl border border-hairline bg-subtle">
          <img
            src={club.imageSrc}
            alt={club.name}
            className="aspect-[21/9] w-full object-cover"
          />
        </div>
        <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-2 font-data text-xs text-ink-muted">
          <span>
            {club.city.toUpperCase()} · {club.scheduleLabel.toUpperCase()}
          </span>
          <span>{club.memberCount} ACTIVE MEMBERS</span>
        </figcaption>
      </figure>

      <div className="mt-8 grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em] text-ink">
            {club.name}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-ink-muted">{club.description}</p>

          <div className="mt-5 flex flex-wrap gap-5 text-sm text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-accent" strokeWidth={1.75} />
              {club.defaultVenue}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-4 w-4 text-accent" strokeWidth={1.75} />
              {club.memberCount} members
            </span>
          </div>

          <Link
            href={`/events/${club.upcomingEventSlug}/register`}
            className="mt-7 inline-flex h-11 items-center gap-2 rounded-lg bg-accent px-6 text-sm font-semibold text-white hover:bg-accent-hover"
          >
            <span>RSVP for Next Meetup</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
          </Link>
        </div>

        <aside className="rounded-2xl border border-hairline bg-surface p-6 lg:col-span-5">
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-accent" strokeWidth={1.75} />
            <h2 className="font-display text-base font-bold text-ink">
              Attendance Streak Leaders (IST)
            </h2>
          </div>
          <ul className="mt-4 divide-y divide-hairline">
            {club.streakLeaders.map((leader, i) => (
              <li key={leader.name} className="flex items-center justify-between py-3 text-sm">
                <div className="flex items-center gap-3">
                  <span className="font-data text-xs text-ink-muted">0{i + 1}</span>
                  <span className="font-medium text-ink">{leader.name}</span>
                </div>
                <span className="font-data text-xs font-semibold text-accent">
                  {leader.weeks}W STREAK · {leader.totalRuns} RUNS
                </span>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
