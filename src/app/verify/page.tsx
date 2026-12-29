"use client";

import { useReducer, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarPlus, Download, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { QrCodeSvg } from "@/components/qr-code-svg";
import { buildIcsContent } from "@/lib/calendar";
import { cn } from "@/lib/cn";
import { initialRunnerHubState, runnerHubReducer } from "@/lib/state-machines";

export default function RunnerHubPage() {
  const [regCode, setRegCode] = useState("SL-7HW4P2");
  const [transferName, setTransferName] = useState("");
  const [transferEmail, setTransferEmail] = useState("");
  const [state, dispatch] = useReducer(runnerHubReducer, initialRunnerHubState);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    dispatch({ type: "START_SEARCH" });
    try {
      const res = await fetch(`/api/runner/lookup?code=${encodeURIComponent(regCode)}`);
      const data = (await res.json()) as {
        found?: boolean;
        error?: string;
        registrationCode?: string;
        eventTitle?: string;
        maskedEmail?: string;
      };
      if (!res.ok || !data.found) {
        dispatch({ type: "SEARCH_FAILED", error: data.error ?? "Registration ID not found." });
        return;
      }
      dispatch({
        type: "SEARCH_FOUND",
        result: {
          registrationCode: data.registrationCode!,
          eventTitle: data.eventTitle!,
          maskedEmail: data.maskedEmail!,
        },
      });
    } catch {
      dispatch({ type: "SEARCH_FAILED", error: "Network error while looking up pass." });
    }
  }

  async function handleTransfer(e: React.FormEvent) {
    e.preventDefault();
    if (state.phase !== "unlocked") return;
    const currentCode = state.result.registrationCode;
    dispatch({ type: "START_TRANSFER" });
    try {
      const res = await fetch("/api/runner/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          registrationCode: currentCode,
          transferType: "bib_transfer",
          newParticipantName: transferName,
          newParticipantEmail: transferEmail,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        newRegistrationCode?: string;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        dispatch({ type: "TRANSFER_FAILED", error: data.error ?? "Transfer failed." });
        return;
      }
      const nextCode = data.newRegistrationCode ?? currentCode;
      setRegCode(nextCode);
      dispatch({
        type: "TRANSFER_SUCCEEDED",
        newRegistrationCode: nextCode,
        message: data.message ?? "BIB transferred and previous QR revoked.",
      });
    } catch {
      dispatch({ type: "TRANSFER_FAILED", error: "Network error while transferring BIB." });
    }
  }

  const activeStage =
    state.phase === "idle" || state.phase === "searching"
      ? 1
      : state.phase === "locked_preview"
        ? 2
        : 3;

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em] text-ink">
            Runner Hub — Pass, Results &amp; Certificates
          </h1>
          <p className="mt-2 max-w-xl text-sm text-ink-muted">
            Look up your Registration ID to access your QR race pass, transfer your BIB before
            cutoff, or download your QR-verified finisher e-certificate. No password required.
          </p>
        </div>

        <span
          data-machine-phase={state.phase}
          className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface px-3 py-1 font-data text-[11px] font-semibold uppercase tracking-wide text-ink-muted"
        >
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              state.phase === "unlocked" || state.phase === "transferred"
                ? "bg-[var(--status-open)]"
                : state.phase === "searching" || state.phase === "transferring"
                  ? "animate-pulse bg-accent"
                  : "bg-ink-muted"
            )}
          />
          {state.phase.replace("_", " ")}
        </span>
      </div>

      {/* Deterministic Pass Lifecycle Strip */}
      <ol className="mt-6 grid grid-cols-3 gap-3 font-data text-xs">
        {[
          { n: 1, label: "1. LOOKUP PASS" },
          { n: 2, label: "2. PRIVACY UNLOCK" },
          { n: 3, label: state.phase === "transferred" ? "3. TRANSFERRED" : "3. QR PASS & ACTIONS" },
        ].map((item) => (
          <li
            key={item.n}
            className={cn(
              "rounded-lg border px-3 py-2 text-center font-medium",
              activeStage === item.n
                ? "border-accent bg-accent-tint text-accent"
                : activeStage > item.n
                  ? "border-[var(--status-open)]/30 bg-surface text-[var(--status-open)]"
                  : "border-hairline bg-surface text-ink-muted"
            )}
          >
            {item.label}
          </li>
        ))}
      </ol>

      <form
        onSubmit={handleLookup}
        className="mt-6 flex flex-col gap-3 rounded-2xl border border-hairline bg-surface p-4 shadow-[var(--shadow-card)] sm:flex-row sm:items-center"
      >
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            strokeWidth={1.75}
          />
          <input
            value={regCode}
            disabled={state.phase === "searching"}
            onChange={(e) => setRegCode(e.target.value.toUpperCase())}
            placeholder="Enter Registration ID (e.g. SL-7HW4P2)"
            required
            className="w-full rounded-lg border border-hairline bg-canvas py-2.5 pl-10 pr-3.5 font-data text-sm uppercase text-ink focus:border-accent focus:outline-none disabled:opacity-60"
          />
        </div>
        <button
          type="submit"
          disabled={state.phase === "searching"}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-accent px-5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
        >
          <span>{state.phase === "searching" ? "Searching..." : "Find Pass"}</span>
          <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
        </button>
      </form>

      {state.phase === "idle" && state.error && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/10 px-4 py-3 text-sm text-[var(--status-danger)]"
        >
          {state.error}
        </div>
      )}

      {state.phase === "locked_preview" && (
        <div className="mt-6 rounded-2xl border border-hairline bg-surface p-6 shadow-[var(--shadow-card)]">
          <p className="font-data text-xs text-ink-muted">MATCH FOUND · PRIVACY PROTECTED</p>
          <h2 className="mt-1 font-display text-xl font-bold text-ink">
            {state.result.eventTitle}
          </h2>
          <p className="mt-2 text-sm text-ink-muted">
            To protect your personal details, we masked your email as{" "}
            <strong className="font-data text-ink">{state.result.maskedEmail}</strong>. Verify via
            one-time code to unlock your QR pass.
          </p>
          <button
            type="button"
            onClick={() => dispatch({ type: "UNLOCK_PASS" })}
            className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-ink px-5 text-sm font-semibold text-ink-inverse hover:opacity-90"
          >
            <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
            <span>Verify &amp; Unlock Pass</span>
          </button>
        </div>
      )}

      {(state.phase === "unlocked" ||
        state.phase === "transferring" ||
        state.phase === "transferred") && (
        <div className="mt-6 grid gap-6 md:grid-cols-12">
          <div className="space-y-5 rounded-2xl border border-hairline bg-surface p-6 md:col-span-7">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <p className="font-data text-xs text-[var(--status-open)]">
                  {state.phase === "transferred"
                    ? "TRANSFERRED · NEW QR ISSUED"
                    : "CONFIRMED · HMAC VERIFIED"}
                </p>
                <h2 className="mt-1 font-display text-xl font-bold text-ink">
                  {state.result.eventTitle}
                </h2>
                <p className="mt-1 text-xs text-ink-muted">
                  Show this QR code at the Dehradun BIB Expo for instant offline check-in.
                </p>
              </div>
              <QrCodeSvg
                value={`STARTLINE:${state.result.registrationCode}:dev-foothills-half`}
                size={120}
                label={`QR Race Pass ${state.result.registrationCode}`}
              />
            </div>

            <dl className="grid grid-cols-2 gap-4 rounded-xl border border-hairline bg-canvas p-4 font-data text-xs">
              <div>
                <dt className="text-ink-muted">REGISTRATION CODE</dt>
                <dd className="mt-1 text-sm font-bold text-ink">{state.result.registrationCode}</dd>
              </div>
              <div>
                <dt className="text-ink-muted">BIB NUMBER</dt>
                <dd className="mt-1 text-sm font-bold text-ink">21-1042</dd>
              </div>
              <div>
                <dt className="text-ink-muted">KIT ADD-ONS</dt>
                <dd className="mt-1 text-sm font-semibold text-ink">Size M Tee · Shuttle</dd>
              </div>
              <div>
                <dt className="text-ink-muted">NET TIME / RANK</dt>
                <dd className="mt-1 text-sm font-semibold text-accent">01:44:28 · #18</dd>
              </div>
            </dl>

            <div className="flex flex-wrap gap-2.5">
              <a
                href="/api/certificates/verify-dehradun-1042/pdf"
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-hover"
              >
                <Download className="h-4 w-4" strokeWidth={1.75} />
                <span>E-Certificate (PDF)</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  const ics = buildIcsContent({
                    uid: state.result.registrationCode,
                    title: state.result.eventTitle,
                    description: `Startline Pass ${state.result.registrationCode} · BIB 21-1042`,
                    location: "Malsi Foothills Start Arena, Dehradun, Uttarakhand",
                    startAt: new Date("2027-01-24T00:00:00.000Z"),
                    durationMinutes: 180,
                  });
                  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `startline-${state.result.registrationCode}.ics`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-hairline bg-canvas px-3.5 text-sm font-medium text-ink hover:bg-subtle"
              >
                <CalendarPlus className="h-4 w-4 text-accent" strokeWidth={1.75} />
                <span>Add to Calendar (.ics)</span>
              </button>
              <a
                href="/api/invoices/ORD-7HW4P2/pdf"
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-10 items-center rounded-lg border border-hairline bg-canvas px-3.5 text-sm font-medium text-ink hover:bg-subtle"
              >
                GST Invoice (PDF)
              </a>
              <Link
                href="/cert/verify-dehradun-1042"
                className="inline-flex h-10 items-center rounded-lg border border-hairline bg-canvas px-3.5 text-sm font-medium text-ink hover:bg-subtle"
              >
                Verify Page
              </Link>
            </div>
          </div>

          <form
            onSubmit={handleTransfer}
            className="space-y-4 rounded-2xl border border-hairline bg-surface p-6 md:col-span-5"
          >
            <div className="flex items-center gap-2">
              <RefreshCw className="h-4 w-4 text-accent" strokeWidth={1.75} />
              <h3 className="font-display text-base font-bold text-ink">
                Self-Serve BIB Transfer
              </h3>
            </div>
            <p className="text-xs leading-relaxed text-ink-muted">
              Can&apos;t make race day? Transfer your slot before cutoff. Your old QR pass is
              immediately revoked.
            </p>
            <input
              required
              disabled={state.phase !== "unlocked"}
              value={transferName}
              onChange={(e) => setTransferName(e.target.value)}
              placeholder="Friend's full name"
              className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none disabled:opacity-60"
            />
            <input
              type="email"
              required
              disabled={state.phase !== "unlocked"}
              value={transferEmail}
              onChange={(e) => setTransferEmail(e.target.value)}
              placeholder="Friend's email"
              className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none disabled:opacity-60"
            />
            {state.phase === "unlocked" && state.transferError && (
              <p
                role="alert"
                className="rounded-lg border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/10 px-3 py-2 text-xs text-[var(--status-danger)]"
              >
                {state.transferError}
              </p>
            )}
            {state.phase === "transferred" && (
              <p
                role="status"
                className="rounded-lg border border-[var(--status-open)]/30 bg-[var(--status-open)]/10 px-3 py-2 text-xs text-ink"
              >
                {state.message} New pass code:{" "}
                <strong className="font-data">{state.newRegistrationCode}</strong>.
              </p>
            )}
            <button
              type="submit"
              disabled={state.phase !== "unlocked"}
              className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-ink px-4 text-sm font-semibold text-ink-inverse hover:opacity-90 disabled:opacity-60"
            >
              {state.phase === "transferring"
                ? "Transferring & revoking QR..."
                : state.phase === "transferred"
                  ? "Pass Transferred"
                  : "Transfer & Revoke Old QR"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
