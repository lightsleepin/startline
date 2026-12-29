import { ArrowRight, CheckCircle2, QrCode, ShieldCheck } from "lucide-react";
import { WeekendDiscovery } from "@/components/weekend-discovery";
import { DEHRADUN_DEV_FIXTURES } from "@/lib/sample-fixtures";

export default function HomePage() {
  return (
    <div>
      <WeekendDiscovery events={DEHRADUN_DEV_FIXTURES} />

      {/* Organizer & Run Club Strip */}
      <section id="organizers" className="mx-auto mt-16 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-hairline bg-surface p-8 sm:p-10 lg:p-12">
          <div className="grid items-start gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <h2 className="font-display text-2xl font-bold leading-tight tracking-[-0.025em] text-ink sm:text-3xl">
                Built for Dehradun race directors, run clubs, and venue hosts.
              </h2>
              <p className="mt-4 max-w-[54ch] text-base leading-relaxed text-ink-muted">
                Publish a weekly free run club in 2 minutes or run a 2,000-participant timed race
                with Razorpay UPI checkout, offline QR expo check-in, and automatic finisher
                certificates.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <a
                  href="#weekend"
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-ink px-5 text-sm font-semibold text-ink-inverse transition-opacity hover:opacity-90"
                >
                  <span>Host an Event</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </a>
                <a
                  href="#weekend"
                  className="inline-flex h-11 items-center rounded-lg border border-hairline bg-canvas px-5 text-sm font-semibold text-ink transition-colors hover:bg-subtle"
                >
                  Start a Free Run Club
                </a>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-3 lg:col-span-6 lg:grid-cols-1">
              <div className="flex items-start gap-3.5">
                <QrCode
                  className="mt-0.5 h-5 w-5 shrink-0 text-accent"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <div>
                  <h3 className="font-display text-sm font-bold text-ink">
                    Offline-first BIB Expo Check-In
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-muted">
                    Scan HMAC-signed QR passes with zero cellular signal and track T-shirt or
                    coffee-pass handoffs cleanly.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <ShieldCheck
                  className="mt-0.5 h-5 w-5 shrink-0 text-accent"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <div>
                  <h3 className="font-display text-sm font-bold text-ink">
                    Atomic Slot Locks &amp; UPI Webhooks
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-muted">
                    Zero overselling on capped runs and zero lost UPI bookings when runners close
                    their browser after payment.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-accent"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <div>
                  <h3 className="font-display text-sm font-bold text-ink">
                    Zero Platform Cut on Refunds
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-muted">
                    Transparent INR fee breakdowns, GST-ready invoices, self-serve BIB transfers,
                    and automated e-certificates.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
