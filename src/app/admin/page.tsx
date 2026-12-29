"use client";

import { useReducer, useState } from "react";
import { CheckCircle2, Globe2, ShieldAlert } from "lucide-react";
import { SEED_CITIES } from "@/lib/cities";
import { cn } from "@/lib/cn";
import {
  asyncActionReducer,
  initialAsyncActionState,
  type AsyncActionEvent,
  type AsyncActionState,
} from "@/lib/state-machines";

interface CityRow {
  slug: string;
  name: string;
  state: string;
  isActive: boolean;
}

const cityToggleReducer = (
  state: AsyncActionState<string>,
  event: AsyncActionEvent<string>
) => asyncActionReducer(state, event);

export default function AdminConsolePage() {
  const [cities, setCities] = useState<CityRow[]>(
    SEED_CITIES.map((c) => ({
      slug: c.slug,
      name: c.name,
      state: c.state,
      isActive: c.isActive,
    }))
  );
  const [actionState, dispatch] = useReducer(cityToggleReducer, initialAsyncActionState<string>());

  async function toggleCity(slug: string, nextActive: boolean) {
    if (actionState.phase === "submitting") return;
    dispatch({ type: "SUBMIT", pendingKey: slug });
    try {
      const res = await fetch("/api/admin/cities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, isActive: nextActive }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        dispatch({ type: "FAIL", error: data.error ?? `Unable to update ${slug}.` });
        return;
      }
      setCities((prev) =>
        prev.map((c) => (c.slug === slug ? { ...c, isActive: nextActive } : c))
      );
      dispatch({
        type: "SUCCEED",
        data: `Updated ${slug} → ${nextActive ? "ACTIVE" : "INACTIVE"}.`,
      });
    } catch {
      dispatch({ type: "FAIL", error: "Network error while updating city status." });
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-[-0.025em] text-ink">
            Platform Admin Console
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Verify organizer KYC submissions before paid events go live, and expand Startline from
            Dehradun to any city in India with one toggle.
          </p>
        </div>

        <span
          data-machine-phase={actionState.phase}
          className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface px-3 py-1 font-data text-[11px] font-semibold uppercase tracking-wide text-ink-muted"
        >
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              actionState.phase === "succeeded"
                ? "bg-[var(--status-open)]"
                : actionState.phase === "failed"
                  ? "bg-[var(--status-danger)]"
                  : actionState.phase === "submitting"
                    ? "animate-pulse bg-accent"
                    : "bg-ink-muted"
            )}
          />
          CITY SYNC · {actionState.phase}
        </span>
      </div>

      {actionState.phase === "succeeded" && (
        <div
          role="status"
          className="mt-6 rounded-lg border border-[var(--status-open)]/30 bg-[var(--status-open)]/10 px-4 py-3 text-sm text-ink"
        >
          {actionState.data}
        </div>
      )}

      {actionState.phase === "failed" && (
        <div
          role="alert"
          className="mt-6 rounded-lg border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/10 px-4 py-3 text-sm text-[var(--status-danger)]"
        >
          {actionState.error}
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
          {cities.map((city) => {
            const isUpdatingThis =
              actionState.phase === "submitting" && actionState.pendingKey === city.slug;
            return (
              <div key={city.slug} className="flex items-center justify-between py-3.5">
                <div>
                  <p className="text-sm font-semibold text-ink">{city.name}</p>
                  <p className="font-data text-xs text-ink-muted">
                    /{city.slug}/events · {city.state}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={actionState.phase === "submitting"}
                  onClick={() => toggleCity(city.slug, !city.isActive)}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 font-data text-xs font-medium transition-colors disabled:opacity-60",
                    city.isActive
                      ? "border-[var(--status-open)]/30 bg-[var(--status-open)]/10 text-[var(--status-open)]"
                      : "border-hairline bg-subtle text-ink-muted hover:text-ink"
                  )}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>
                    {isUpdatingThis ? "SAVING..." : city.isActive ? "LIVE" : "ENABLE CITY"}
                  </span>
                </button>
              </div>
            );
          })}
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
          settlement details; every approval validates transitions through{" "}
          <code className="font-data text-xs text-ink">kycMachine</code> and writes an immutable
          entry in <code className="font-data text-xs text-ink">audit_logs</code>.
        </p>
      </section>
    </div>
  );
}
