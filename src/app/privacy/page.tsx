"use client";

import { useReducer } from "react";
import { AlertTriangle, Download, ShieldCheck, Trash2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { erasureFlowReducer, initialErasureFlowState } from "@/lib/state-machines";

export default function PrivacyPage() {
  const [erasure, dispatch] = useReducer(erasureFlowReducer, initialErasureFlowState);

  async function handleConfirmDelete() {
    if (erasure.phase !== "confirming") return;
    dispatch({ type: "CONFIRM_ERASE" });
    try {
      const res = await fetch("/api/privacy/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: true }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        dispatch({ type: "ERASE_FAILED", error: data.error ?? "Unable to process erasure." });
        return;
      }
      dispatch({
        type: "ERASE_SUCCEEDED",
        message: data.message ?? "Your personal data has been anonymized.",
      });
    } catch {
      dispatch({ type: "ERASE_FAILED", error: "Network error while submitting erasure request." });
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em] text-ink">
            Privacy &amp; DPDPA 2023 Controls
          </h1>
          <p className="mt-3 text-base leading-relaxed text-ink-muted">
            Startline collects only the details required for event safety, emergency contacts, BIB
            timing, and GST-compliant payment receipts. Under India&apos;s Digital Personal Data
            Protection Act (DPDPA 2023), you control your data at all times.
          </p>
        </div>
        <span
          data-machine-phase={erasure.phase}
          className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface px-3 py-1 font-data text-[11px] font-semibold uppercase tracking-wide text-ink-muted"
        >
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              erasure.phase === "succeeded"
                ? "bg-[var(--status-open)]"
                : erasure.phase === "confirming"
                  ? "bg-[var(--status-warn)]"
                  : erasure.phase === "failed"
                    ? "bg-[var(--status-danger)]"
                    : erasure.phase === "submitting"
                      ? "animate-pulse bg-accent"
                      : "bg-ink-muted"
            )}
          />
          ERASURE · {erasure.phase}
        </span>
      </div>

      <div className="mt-8 space-y-4 rounded-2xl border border-hairline bg-surface p-6 shadow-[var(--shadow-card)]">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 text-accent" strokeWidth={1.75} />
          <div>
            <h2 className="font-display text-base font-bold text-ink">Your Data Rights</h2>
            <p className="mt-1 text-sm text-ink-muted">
              Export a machine-readable JSON copy of your profile and registrations, or request
              account anonymization (which erases personal fields while preserving statutory GST
              invoice records).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <a
            href="/api/privacy/export"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-hover"
          >
            <Download className="h-4 w-4" strokeWidth={1.75} />
            <span>Export My Data (JSON)</span>
          </a>

          {(erasure.phase === "idle" || erasure.phase === "failed") && (
            <button
              type="button"
              onClick={() => dispatch({ type: "REQUEST_CONFIRM" })}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-[var(--status-danger)]/40 bg-canvas px-4 text-sm font-semibold text-[var(--status-danger)] hover:bg-[var(--status-danger)]/10"
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.75} />
              <span>Request Data Erasure</span>
            </button>
          )}
        </div>

        {erasure.phase === "confirming" && (
          <div
            role="alertdialog"
            aria-label="Confirm DPDPA data erasure"
            className="rounded-xl border border-[var(--status-warn)]/40 bg-[var(--status-warn)]/10 p-4"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-warn)]"
                strokeWidth={2}
              />
              <div className="space-y-3">
                <p className="text-sm font-medium text-ink">
                  Confirm permanent PII anonymization? Your name, phone, and emergency contact will
                  be erased while statutory GST invoice records remain intact.
                </p>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={handleConfirmDelete}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--status-danger)] px-4 text-xs font-semibold text-white hover:opacity-90"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
                    <span>Confirm Permanent Erasure</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: "CANCEL" })}
                    className="inline-flex h-9 items-center rounded-lg border border-hairline bg-surface px-4 text-xs font-medium text-ink hover:bg-subtle"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {erasure.phase === "submitting" && (
          <p role="status" className="rounded-lg bg-subtle px-3.5 py-2.5 text-sm text-ink-muted">
            Processing DPDPA anonymization request...
          </p>
        )}

        {erasure.phase === "succeeded" && (
          <p
            role="status"
            className="rounded-lg border border-[var(--status-open)]/30 bg-[var(--status-open)]/10 px-3.5 py-2.5 text-sm text-ink"
          >
            {erasure.message}
          </p>
        )}

        {erasure.phase === "failed" && (
          <p
            role="alert"
            className="rounded-lg border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/10 px-3.5 py-2.5 text-sm text-[var(--status-danger)]"
          >
            {erasure.error}
          </p>
        )}
      </div>
    </div>
  );
}
