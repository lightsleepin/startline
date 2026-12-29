import Link from "next/link";
import { Users } from "lucide-react";
import { DEHRADUN_CLUBS } from "@/lib/catalog";

export const metadata = {
  title: "Dehradun Run Clubs & Weekly Sports Communities — Startline",
  description: "Join weekly Sunday run clubs and recurring sports communities in Dehradun with 10-second QR RSVP and attendance streaks.",
};

export default function ClubsDirectoryPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-[-0.025em] text-ink sm:text-4xl">
            Dehradun Run Clubs &amp; Communities
          </h1>
          <p className="mt-2 max-w-xl text-sm text-ink-muted">
            Weekly morning runs, ladder games, and recurring sports rituals—free 10-second RSVP,
            QR check-in, and IST attendance streaks.
          </p>
        </div>
        <Link
          href="/dashboard/organizer"
          className="inline-flex h-10 items-center self-start rounded-lg bg-ink px-4 text-sm font-semibold text-ink-inverse hover:opacity-90 sm:self-auto"
        >
          Start a Free Club
        </Link>
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {DEHRADUN_CLUBS.map((club) => (
          <Link
            key={club.id}
            href={`/clubs/${club.slug}`}
            className="group overflow-hidden rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] transition-transform duration-200 hover:-translate-y-0.5"
          >
            <div className="overflow-hidden border-b border-hairline bg-subtle">
              <img
                src={club.imageSrc}
                alt={club.name}
                className="aspect-[16/9] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />
            </div>
            <div className="p-6">
              <div className="flex items-center justify-between font-data text-xs text-ink-muted">
                <span className="text-[var(--status-open)]">
                  {club.isFree ? "FREE COMMUNITY" : "WEEKLY CLUB"}
                </span>
                <span>{club.scheduleLabel.toUpperCase()}</span>
              </div>
              <h2 className="mt-2 font-display text-xl font-bold text-ink group-hover:text-accent">
                {club.name}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">{club.description}</p>
              <div className="mt-5 flex items-center justify-between border-t border-hairline pt-4 text-xs text-ink-muted">
                <span>{club.defaultVenue}</span>
                <span className="inline-flex items-center gap-1 font-data font-medium text-ink">
                  <Users className="h-3.5 w-3.5 text-accent" strokeWidth={1.75} />
                  {club.memberCount} members
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
