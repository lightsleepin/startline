import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-hairline bg-surface">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-1">
            <div className="flex items-center gap-2 font-display text-base font-extrabold tracking-tight text-ink">
              <span>STARTLINE</span>
              <span aria-hidden="true" className="text-accent">
                /
              </span>
              <span className="font-sans text-sm font-medium text-ink-muted">Dehradun</span>
            </div>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-ink-muted">
              Timed races, weekly run clubs, cycling rides, and local sports tournaments—starting in
              Dehradun and built for every city in India.
            </p>
          </div>

          <div>
            <h2 className="font-data text-xs font-medium uppercase tracking-wider text-ink-muted">
              Discover
            </h2>
            <ul className="mt-3 space-y-2.5 text-sm text-ink">
              <li>
                <Link href="/events" className="hover:text-accent">
                  Upcoming Events
                </Link>
              </li>
              <li>
                <Link href="/clubs" className="hover:text-accent">
                  Weekly Run Clubs
                </Link>
              </li>
              <li>
                <Link href="/verify" className="hover:text-accent">
                  Find My QR Pass
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="font-data text-xs font-medium uppercase tracking-wider text-ink-muted">
              Organizers
            </h2>
            <ul className="mt-3 space-y-2.5 text-sm text-ink">
              <li>
                <Link href="/dashboard/organizer" className="hover:text-accent">
                  Host an Event or Club
                </Link>
              </li>
              <li>
                <Link href="/expo/dev-foothills-half" className="hover:text-accent">
                  Offline BIB Expo Check-In
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="hover:text-accent">
                  Pricing &amp; Settlements
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="font-data text-xs font-medium uppercase tracking-wider text-ink-muted">
              Trust &amp; Legal
            </h2>
            <ul className="mt-3 space-y-2.5 text-sm text-ink">
              <li>
                <Link href="/privacy" className="hover:text-accent">
                  Privacy &amp; DPDPA 2023 Controls
                </Link>
              </li>
              <li>
                <span className="text-ink-muted">Razorpay UPI · Auto GST Invoices</span>
              </li>
              <li>
                <span className="text-ink-muted">All times in IST (Asia/Kolkata)</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-hairline pt-6 text-xs text-ink-muted sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} Startline. Built for Dehradun athletes and organizers.</p>
          <p className="font-data">DEHRADUN · UTTARAKHAND · INDIA</p>
        </div>
      </div>
    </footer>
  );
}
