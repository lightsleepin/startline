"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const CONSENT_KEY = "startline-dpdpa-consent";

export function DpdpaConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(CONSENT_KEY)) {
        setVisible(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  function saveChoice(choice: "essential" | "all") {
    try {
      localStorage.setItem(CONSENT_KEY, choice);
    } catch {
      // Ignore storage errors
    }
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="DPDPA 2023 Privacy & Cookie Consent"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-3xl rounded-2xl border border-hairline bg-surface p-4 shadow-[var(--shadow-search)] sm:flex sm:items-center sm:justify-between sm:gap-6 sm:px-5"
    >
      <p className="text-xs leading-relaxed text-ink-muted">
        We use essential cookies for OTP sessions and checkout security. Under India&apos;s{" "}
        <strong className="text-ink">DPDPA 2023</strong>, you can export or erase your personal data
        anytime in{" "}
        <Link href="/privacy" className="font-medium text-accent hover:underline">
          Privacy
        </Link>
        .
      </p>
      <div className="mt-3 flex shrink-0 items-center gap-2 sm:mt-0">
        <button
          type="button"
          onClick={() => saveChoice("essential")}
          className="h-8 rounded-lg border border-hairline bg-canvas px-3 text-xs font-medium text-ink hover:bg-subtle"
        >
          Essential only
        </button>
        <button
          type="button"
          onClick={() => saveChoice("all")}
          className="h-8 rounded-lg bg-ink px-3.5 text-xs font-semibold text-ink-inverse hover:opacity-90"
        >
          Accept all
        </button>
      </div>
    </div>
  );
}
