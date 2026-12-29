"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown, Menu, X } from "lucide-react";
import { ThemeToggle } from "./theme-toggle";

const NAV_LINKS = [
  { href: "/#weekend", label: "Events" },
  { href: "/#weekend", label: "Run Clubs" },
  { href: "/#verify", label: "Results" },
  { href: "/#organizers", label: "For Organizers" },
];

export function SiteHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex items-center gap-2 font-display text-base font-extrabold tracking-tight text-ink"
          >
            <span>STARTLINE</span>
          </Link>
          <span aria-hidden="true" className="text-base font-semibold text-accent">
            /
          </span>
          <button
            type="button"
            aria-label="Current launch city: Dehradun"
            className="inline-flex items-center gap-1 text-sm font-medium text-ink-muted transition-colors hover:text-ink"
          >
            <span>Dehradun</span>
            <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>

        <nav aria-label="Primary" className="hidden items-center gap-7 md:flex">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="text-sm font-medium text-ink-muted transition-colors hover:text-ink"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <ThemeToggle />
          <Link
            href="/#verify"
            className="px-2.5 py-2 text-sm font-medium text-ink-muted transition-colors hover:text-ink"
          >
            Find Pass
          </Link>
          <Link
            href="/#organizers"
            className="px-2.5 py-2 text-sm font-medium text-ink-muted transition-colors hover:text-ink"
          >
            Sign in
          </Link>
          <Link
            href="/#organizers"
            className="inline-flex h-9 items-center rounded-lg bg-ink px-4 text-sm font-semibold text-ink-inverse transition-opacity hover:opacity-90"
          >
            Host an Event
          </Link>
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-surface text-ink"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" strokeWidth={1.75} />
            ) : (
              <Menu className="h-4 w-4" strokeWidth={1.75} />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-hairline bg-surface px-4 py-4 md:hidden">
          <nav aria-label="Mobile" className="flex flex-col gap-3">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="py-1.5 text-sm font-medium text-ink"
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-2 flex items-center gap-3 border-t border-hairline pt-3">
              <Link
                href="/#verify"
                onClick={() => setMobileOpen(false)}
                className="flex-1 rounded-lg border border-hairline px-3 py-2 text-center text-sm font-medium text-ink"
              >
                Find Pass
              </Link>
              <Link
                href="/#organizers"
                onClick={() => setMobileOpen(false)}
                className="flex-1 rounded-lg bg-ink px-3 py-2 text-center text-sm font-semibold text-ink-inverse"
              >
                Host an Event
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
