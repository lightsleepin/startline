"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Mail, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/cn";

export default function LoginPage() {
  const router = useRouter();
  const [role, setRole] = useState<"runner" | "organizer">("runner");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "verify">("email");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, purpose: "login" }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; devPreviewCode?: string };
      if (!res.ok) {
        setError(data.error ?? "Unable to send code.");
        return;
      }
      setDevCode(data.devPreviewCode ?? null);
      setStep("verify");
    } catch {
      setError("Network error while sending verification code.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, role, name: name || undefined, purpose: "login" }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setError(data.error ?? "Invalid code.");
        return;
      }
      router.push(role === "organizer" ? "/dashboard/organizer" : "/verify");
    } catch {
      setError("Unable to verify code right now.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <div className="rounded-2xl border border-hairline bg-surface p-7 shadow-[var(--shadow-card)] sm:p-8">
        <h1 className="font-display text-2xl font-extrabold tracking-[-0.025em] text-ink">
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
              aria-selected={role === tab}
              onClick={() => setRole(tab)}
              className={cn(
                "rounded-lg py-2 text-sm font-semibold transition-colors",
                role === tab
                  ? "bg-surface text-ink shadow-xs"
                  : "text-ink-muted hover:text-ink"
              )}
            >
              {tab === "runner" ? "Athlete / Runner" : "Organizer / Club"}
            </button>
          ))}
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/10 px-3.5 py-2.5 text-sm text-[var(--status-danger)]"
          >
            {error}
          </div>
        )}

        {step === "email" ? (
          <form onSubmit={handleRequestOtp} className="mt-6 space-y-4">
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-ink">
                Full name <span className="text-ink-muted">(optional for returning users)</span>
              </label>
              <input
                id="name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Negi"
                className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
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
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-hairline bg-canvas py-2.5 pl-10 pr-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-60"
            >
              <span>{loading ? "Sending code..." : "Send 6-digit code"}</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="mt-6 space-y-4">
            <div className="rounded-lg border border-hairline bg-subtle px-3.5 py-2.5 text-xs text-ink-muted">
              Code sent to <span className="font-semibold text-ink">{email}</span>. Expires in 5
              minutes.
              {devCode && (
                <div className="mt-1 font-data text-xs font-semibold text-accent">
                  Dev mode code: {devCode}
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
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                placeholder="123456"
                className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 font-data text-base tracking-[0.25em] text-ink placeholder:tracking-normal placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-ink px-4 text-sm font-semibold text-ink-inverse transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />
              <span>{loading ? "Verifying..." : "Verify & continue"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setStep("email");
                setCode("");
                setError(null);
              }}
              className="w-full py-1 text-center text-xs font-medium text-ink-muted hover:text-ink"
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
