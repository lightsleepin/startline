"use client";

import { useState } from "react";
import { CheckCircle2, Globe2, ShieldAlert } from "lucide-react";
import { SEED_CITIES } from "@/lib/cities";
import { cn } from "@/lib/cn";

interface CityRow {
  slug: string;
  name: string;
  state: string;
  isActive: boolean;
}

export default function AdminConsolePage() {
  const [cities, setCities] = useState<CityRow[]>(
    SEED_CITIES.map((c) => ({
      slug: c.slug,
      name: c.name,
      state: c.state,
      isActive: c.isActive,
    }))
  );
  const [notice, setNotice] = useState<string | null>(null);

  async function toggleCity(slug: string, nextActive: boolean) {
    setNotice(null);
    const res = await fetch("/api/admin/cities", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug, isActive: nextActive }),
    });
    if (res.ok) {
      setCities((prev) =>
        prev.map((c) => (c.slug === slug ? { ...c, isActive: nextActive } : c))
      );
      setNotice(`Updated ${slug} -> ${nextActive ? "ACTIVE" : "INACTIVE"}.`);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-display text-3xl font-extrabold tracking-[-0.025em] text-ink">
        Platform Admin Console
      </h1>
      <p className="mt-1.5 text-sm text-ink-muted">
        Verify organizer KYC submissions before paid events go live, and expand Startline from
        Dehradun to any city in India with one toggle.
      </p>

      {notice && (
        <div className="mt-6 rounded-lg border border-hairline bg-surface px-4 py-3 text-sm text-ink">
          {notice}
        </div>
      )}

      <section className="mt-8 rounded-2xl border border-hairline bg-surface p-6 shadow-[var(--shadow-card)]">
        <div className="flex items-center gap-2.5">
          <Globe2 className="h-5 w-5 text-accent" strokeWidth={1.75} />
          <h2 className="font-display text-lg font-bold text-ink">
            City Launch Manager (Dehradun → Nationwide)
          </h2>
        </div>

        <div className="mt-5 divide-y divide-hairline">
          {cities.map((city) => (
            <div key={city.slug} className="flex items-center justify-between py-3.5">
              <div>
                <p className="text-sm font-semibold text-ink">{city.name}</p>
                <p className="font-data text-xs text-ink-muted">
                  /{city.slug}/events · {city.state}
                </p>
              </div>
              <button
                type="button"
                onClick={() => toggleCity(city.slug, !city.isActive)}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 font-data text-xs font-medium transition-colors",
                  city.isActive
                    ? "border-[var(--status-open)]/30 bg-[var(--status-open)]/10 text-[var(--status-open)]"
                    : "border-hairline bg-subtle text-ink-muted hover:text-ink"
                )}
              >
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>{city.isActive ? "LIVE" : "ENABLE CITY"}</span>
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-hairline bg-surface p-6 shadow-[var(--shadow-card)]">
        <div className="flex items-center gap-2.5">
          <ShieldAlert className="h-5 w-5 text-accent" strokeWidth={1.75} />
          <h2 className="font-display text-lg font-bold text-ink">Organizer KYC Gate</h2>
        </div>
        <p className="mt-2 text-sm text-ink-muted">
          Connected to <code className="font-data text-xs text-ink">POST /api/admin/kyc</code>.
          All paid events are blocked until an admin approves the organizer&apos;s PAN and bank
          settlement details; every approval writes an immutable entry in{" "}
          <code className="font-data text-xs text-ink">audit_logs</code>.
        </p>
      </section>
    </div>
  );
}
