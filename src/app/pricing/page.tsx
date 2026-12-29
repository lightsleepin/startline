import Link from "next/link";
import { Check } from "lucide-react";

export const metadata = {
  title: "Pricing — Startline for Organizers & Run Clubs",
  description: "Free for weekly run clubs and your first 100 tickets. Transparent 2% fee thereafter with zero platform cut on refunds.",
};

const PLANS = [
  {
    name: "Run Clubs & Community",
    price: "₹0",
    subtitle: "Free forever for ₹0 community runs and your first 100 paid registrations.",
    features: [
      "Unlimited weekly/monthly club meetups",
      "10-second QR RSVP & offline check-in PWA",
      "IST attendance streaks & member list",
      "Instant WhatsApp share cards",
    ],
    cta: "Start a Free Club",
    href: "/dashboard/organizer",
  },
  {
    name: "Growth Races & Tournaments",
    price: "2%",
    subtitle: "Per paid ticket after first 100 free slots (+ standard Razorpay gateway fee).",
    features: [
      "Atomic slot locks & auto-waitlists",
      "Optional checkout add-ons (T-shirts, shuttles)",
      "1-click college/sponsor voucher batches",
      "Auto GST invoices & 0% fee on refunds",
      "Timing CSV upload & QR e-certificates",
    ],
    cta: "Host a Paid Event",
    href: "/dashboard/organizer",
  },
];

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em] text-ink sm:text-4xl">
        Simple, organizer-friendly pricing.
      </h1>
      <p className="mt-3 max-w-xl text-base text-ink-muted">
        No setup fee. No monthly minimum. Zero platform take on refunds.
      </p>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {PLANS.map((plan) => (
          <div
            key={plan.name}
            className="flex flex-col rounded-2xl border border-hairline bg-surface p-7 shadow-[var(--shadow-card)]"
          >
            <h2 className="font-display text-xl font-bold text-ink">{plan.name}</h2>
            <p className="mt-3 font-data text-4xl font-bold text-ink">{plan.price}</p>
            <p className="mt-2 text-sm text-ink-muted">{plan.subtitle}</p>
            <ul className="mt-6 flex-1 space-y-3 text-sm text-ink">
              {plan.features.map((f) => (
                <li key={f} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" strokeWidth={2} />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
            <Link
              href={plan.href}
              className="mt-8 inline-flex h-11 items-center justify-center rounded-lg bg-ink px-5 text-sm font-semibold text-ink-inverse hover:opacity-90"
            >
              {plan.cta}
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
