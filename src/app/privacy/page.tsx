"use client";

import { useState } from "react";
import { Download, ShieldCheck, Trash2 } from "lucide-react";

export default function PrivacyPage() {
  const [status, setStatus] = useState<string | null>(null);

  async function handleDelete() {
    setStatus(null);
    const res = await fetch("/api/privacy/delete", { method: "POST" });
    const data = (await res.json()) as { message?: string; error?: string };
    setStatus(data.message ?? data.error ?? "Request processed.");
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em] text-ink">
        Privacy &amp; DPDPA 2023 Controls
      </h1>
      <p className="mt-3 text-base leading-relaxed text-ink-muted">
        Startline collects only the details required for event safety, emergency contacts, BIB
        timing, and GST-compliant payment receipts. Under India&apos;s Digital Personal Data
        Protection Act (DPDPA 2023), you control your data at all times.
      </p>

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
          <button
            type="button"
            onClick={handleDelete}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-[var(--status-danger)]/40 bg-canvas px-4 text-sm font-semibold text-[var(--status-danger)] hover:bg-[var(--status-danger)]/10"
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.75} />
            <span>Request Data Erasure</span>
          </button>
        </div>

        {status && (
          <p className="rounded-lg bg-subtle px-3.5 py-2.5 text-sm text-ink">{status}</p>
        )}
      </div>
    </div>
  );
}
