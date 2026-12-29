"use client";

import { useReducer } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Mail, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/cn";
import { authOtpReducer, initialAuthOtpState } from "@/lib/state-machines";

export default function LoginPage() {
  const router = useRouter();
  const [state, dispatch] = useReducer(authOtpReducer, initialAuthOtpState);

  const isBusy = state.phase === "requesting_otp" || state.phase === "verifying_otp";
  const isOtpStep = state.phase === "entering_otp" || state.phase === "verifying_otp";
  const activeError =
    state.phase === "entering_email" || state.phase === "entering_otp" ? state.error : null;

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    if (state.phase !== "entering_email") return;
    const targetEmail = state.email;
    dispatch({ type: "SUBMIT_EMAIL" });
    try {
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail, purpose: "login" }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; devPreviewCode?: string };
      if (!res.ok) {
        dispatch({ type: "REQUEST_FAILED", error: data.error ?? "Unable to send code." });
        return;
      }
      dispatch({ type: "OTP_SENT", devCode: data.devPreviewCode ?? null });
    } catch {
      dispatch({
        type: "REQUEST_FAILED",
        error: "Network error while sending verification code.",
      });
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (state.phase !== "entering_otp") return;
    const { email, code, role, name } = state;
    dispatch({ type: "SUBMIT_OTP" });
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, role, name: name || undefined, purpose: "login" }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        dispatch({ type: "VERIFY_FAILED", error: data.error ?? "Invalid code." });
        return;
      }
      dispatch({ type: "VERIFY_SUCCEEDED" });
      router.push(role === "organizer" ? "/dashboard/organizer" : "/verify");
    } catch {
      dispatch({ type: "VERIFY_FAILED", error: "Unable to verify code right now." });
    }
  }

  const phaseLabel =
    state.phase === "entering_email"
      ? "STEP 1 OF 2 · EMAIL"
      : state.phase === "requesting_otp"
        ? "STEP 1 OF 2 · SENDING CODE"
        : state.phase === "entering_otp"
          ? "STEP 2 OF 2 · VERIFY OTP"
          : state.phase === "verifying_otp"
            ? "STEP 2 OF 2 · VERIFYING"
            : "AUTHENTICATED · REDIRECTING";

  return (
    <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <div className="rounded-2xl border border-hairline bg-surface p-7 shadow-[var(--shadow-card)] sm:p-8">
        <div className="flex items-center justify-between gap-2">
          <span
            data-machine-phase={state.phase}
            className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-subtle px-2.5 py-1 font-data text-[11px] font-semibold tracking-wide text-ink-muted"
          >
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                state.phase === "authenticated"
                  ? "bg-[var(--status-open)]"
                  : isBusy
                    ? "animate-pulse bg-accent"
                    : "bg-accent"
              )}
            />
            {phaseLabel}
          </span>
        </div>

        <h1 className="mt-4 font-display text-2xl font-extrabold tracking-[-0.025em] text-ink">
          Sign in to Startline
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          Passwordless email OTP sign-in for athletes, run club leads, and race organizers.
        </p>

        <div
          role="tablist"
          aria-label="Account role"
          className="mt-6 grid grid-cols-2 rounded-xl border border-hairline bg-subtle p-1"
        >
          {(["runner", "organizer"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              disabled={isBusy}
              aria-selected={state.role === tab}
              onClick={() => dispatch({ type: "SET_ROLE", role: tab })}
              className={cn(
                "rounded-lg py-2 text-sm font-semibold transition-colors disabled:opacity-60",
                state.role === tab
                  ? "bg-surface text-ink shadow-xs"
                  : "text-ink-muted hover:text-ink"
              )}
            >
              {tab === "runner" ? "Athlete / Runner" : "Organizer / Club"}
            </button>
          ))}
        </div>

        {activeError && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/10 px-3.5 py-2.5 text-sm text-[var(--status-danger)]"
          >
            {activeError}
          </div>
        )}

        {!isOtpStep ? (
          <form onSubmit={handleRequestOtp} className="mt-6 space-y-4">
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-ink">
                Full name <span className="text-ink-muted">(optional for returning users)</span>
              </label>
              <input
                id="name"
                type="text"
                disabled={isBusy}
                value={state.phase === "authenticated" ? "" : state.name}
                onChange={(e) => dispatch({ type: "SET_NAME", name: e.target.value })}
                placeholder="Aarav Negi"
                className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-ink">
                Email address
              </label>
              <div className="relative mt-1.5">
                <Mail
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                  strokeWidth={1.75}
                />
                <input
                  id="email"
                  type="email"
                  required
                  disabled={isBusy}
                  value={state.email}
                  onChange={(e) => dispatch({ type: "SET_EMAIL", email: e.target.value })}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-hairline bg-canvas py-2.5 pl-10 pr-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none disabled:opacity-60"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-60"
            >
              <span>{state.phase === "requesting_otp" ? "Sending code..." : "Send 6-digit code"}</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="mt-6 space-y-4">
            <div className="rounded-lg border border-hairline bg-subtle px-3.5 py-2.5 text-xs text-ink-muted">
              Code sent to <span className="font-semibold text-ink">{state.email}</span>. Expires in
              5 minutes.
              {state.devCode && (
                <div className="mt-1 font-data text-xs font-semibold text-accent">
                  Dev mode code: {state.devCode}
                </div>
              )}
            </div>

            <div>
              <label htmlFor="otp" className="block text-sm font-medium text-ink">
                6-digit verification code
              </label>
              <input
                id="otp"
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                disabled={isBusy}
                value={state.code}
                onChange={(e) => dispatch({ type: "SET_CODE", code: e.target.value })}
                placeholder="123456"
                className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 font-data text-base tracking-[0.25em] text-ink placeholder:tracking-normal placeholder:text-ink-muted focus:border-accent focus:outline-none disabled:opacity-60"
              />
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-ink px-4 text-sm font-semibold text-ink-inverse transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />
              <span>{state.phase === "verifying_otp" ? "Verifying..." : "Verify & continue"}</span>
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => dispatch({ type: "CHANGE_EMAIL" })}
              className="w-full py-1 text-center text-xs font-medium text-ink-muted hover:text-ink disabled:opacity-60"
            >
              Use a different email address
            </button>
          </form>
        )}

        <div className="mt-6 flex items-center gap-2 border-t border-hairline pt-4 text-xs text-ink-muted">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--status-open)]" strokeWidth={1.75} />
          <span>Protected by Cloudflare Turnstile &amp; rate-limited OTP sessions.</span>
        </div>
      </div>
    </div>
  );
}
