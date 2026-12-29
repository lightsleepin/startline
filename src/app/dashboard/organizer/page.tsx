"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CalendarPlus,
  CheckCircle2,
  FileSpreadsheet,
  QrCode,
  ShieldCheck,
  Ticket,
} from "lucide-react";
import { cn } from "@/lib/cn";

type OrgTab = "builder" | "vouchers" | "csv" | "kyc";

export default function OrganizerDashboardPage() {
  const [activeTab, setActiveTab] = useState<OrgTab>("builder");

  // Event Builder state
  const [title, setTitle] = useState("Doon Sunday Coffee Run");
  const [slug, setSlug] = useState("doon-sunday-coffee-run");
  const [sportType, setSportType] = useState("run_club");
  const [format, setFormat] = useState("club_meetup");
  const [venueName, setVenueName] = useState("Rajpur Road Trailhead, Dehradun");
  const [categoryName, setCategoryName] = useState("5K Community Run");
  const [priceInr, setPriceInr] = useState("0");
  const [capacity, setCapacity] = useState("100");
  const [addonName, setAddonName] = useState("Post-Run Espresso & Banana Bread");
  const [addonPriceInr, setAddonPriceInr] = useState("199");
  const [eventResult, setEventResult] = useState<string | null>(null);

  // Voucher Batch state
  const [voucherPrefix, setVoucherPrefix] = useState("UPES");
  const [voucherBatchLabel, setVoucherBatchLabel] = useState("UPES Dehradun Runners 2027");
  const [voucherCount, setVoucherCount] = useState("10");
  const [generatedCodes, setGeneratedCodes] = useState<string[]>([]);

  // CSV / Townscript Importer state
  const [csvText, setCsvText] = useState(
    "Attendee Name,Email Id,Phone Number,Ticket Name,T-Shirt Size\nAarav Negi,aarav@doon.in,9876543210,10K Timed Run,M\nMeera Rawat,meera@doon.in,9876543211,21K Half Marathon,S"
  );
  const [csvResult, setCsvResult] = useState<{
    importedCount: number;
    errorCount: number;
    preview: { name: string; email: string; categoryName: string }[];
  } | null>(null);

  // KYC state
  const [orgName, setOrgName] = useState("Doon Runners Club");
  const [orgSlug, setOrgSlug] = useState("doon-runners-club");
  const [pan, setPan] = useState("ABCDE1234F");
  const [ifsc, setIfsc] = useState("HDFC0001234");
  const [accountNum, setAccountNum] = useState("50200012345678");
  const [supportEmail, setSupportEmail] = useState("hello@doonrunners.in");
  const [supportPhone, setSupportPhone] = useState("9876543210");
  const [kycResult, setKycResult] = useState<string | null>(null);

  async function handleCreateEvent(e: React.FormEvent) {
    e.preventDefault();
    setEventResult(null);
    const startAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const registrationClosesAt = new Date(Date.now() + 6 * 24 * 60 * 60 * 1000).toISOString();

    const res = await fetch("/api/organizer/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        citySlug: "dehradun",
        title,
        slug,
        sportType,
        format,
        startAt,
        registrationClosesAt,
        venueName,
        publishNow: true,
        categories: [
          {
            name: categoryName,
            pricePaise: Math.round(Number(priceInr || 0) * 100),
            capacity: Number(capacity || 100),
          },
        ],
        addons: addonName.trim()
          ? [
              {
                name: addonName.trim(),
                pricePaise: Math.round(Number(addonPriceInr || 0) * 100),
                showAtExpo: true,
              },
            ]
          : [],
      }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      status?: string;
      slug?: string;
      error?: string;
      kycNotice?: string;
    };
    if (!res.ok) {
      setEventResult(`Error: ${data.error ?? "Could not create event."}`);
      return;
    }
    setEventResult(
      `Saved "${data.slug}" as ${data.status?.toUpperCase()}.${data.kycNotice ? ` Note: ${data.kycNotice}` : ""}`
    );
  }

  async function handleGenerateVouchers(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/organizer/vouchers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prefix: voucherPrefix,
        batchLabel: voucherBatchLabel,
        count: Number(voucherCount || 10),
        discountType: "percent",
        value: 100,
      }),
    });
    const data = (await res.json()) as { codes?: string[] };
    setGeneratedCodes(data.codes ?? []);
  }

  async function handleImportCsv(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/organizer/import-csv", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ csvText }),
    });
    const data = (await res.json()) as {
      importedCount: number;
      errorCount: number;
      preview: { name: string; email: string; categoryName: string }[];
    };
    if (res.ok) setCsvResult(data);
  }

  async function handleSubmitKyc(e: React.FormEvent) {
    e.preventDefault();
    setKycResult(null);
    const res = await fetch("/api/organizer/kyc", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: orgName,
        slug: orgSlug,
        type: "run_club",
        citySlug: "dehradun",
        panNumber: pan,
        bankIfsc: ifsc,
        bankAccountNumber: accountNum,
        supportEmail,
        supportPhone,
      }),
    });
    const data = (await res.json()) as { kycStatus?: string; error?: string; message?: string };
    setKycResult(
      res.ok
        ? data.message ?? `KYC status updated to ${data.kycStatus}.`
        : `Error: ${data.error ?? "KYC submission failed."}`
    );
  }

  const TABS: { id: OrgTab; label: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }[] = [
    { id: "builder", label: "Event & Club Builder", icon: CalendarPlus },
    { id: "vouchers", label: "Sponsor / College Vouchers", icon: Ticket },
    { id: "csv", label: "Townscript / CSV Import", icon: FileSpreadsheet },
    { id: "kyc", label: "KYC & Payout Setup", icon: ShieldCheck },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-[-0.025em] text-ink">
            Organizer &amp; Run Club Studio
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Create Dehradun races, weekly run clubs, checkout add-ons, sponsor vouchers, and offline
            expo rosters.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            href="/expo/dev-foothills-half"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3.5 text-sm font-medium text-ink hover:bg-subtle"
          >
            <QrCode className="h-4 w-4 text-accent" strokeWidth={1.75} />
            <span>Open Expo Scanner</span>
          </Link>
          <Link
            href="/admin"
            className="inline-flex h-9 items-center rounded-lg border border-hairline bg-surface px-3.5 text-sm font-medium text-ink-muted hover:text-ink"
          >
            Admin Console
          </Link>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Organizer tools"
        className="mt-8 flex gap-6 overflow-x-auto border-b border-hairline"
      >
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            onClick={() => setActiveTab(id)}
            className={cn(
              "relative inline-flex shrink-0 items-center gap-2 pb-3 text-sm font-medium transition-colors",
              activeTab === id
                ? "text-accent after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-accent"
                : "text-ink-muted hover:text-ink"
            )}
          >
            <Icon className="h-4 w-4" strokeWidth={1.75} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      <div className="mt-8 rounded-2xl border border-hairline bg-surface p-6 shadow-[var(--shadow-card)] sm:p-8">
        {activeTab === "builder" && (
          <form onSubmit={handleCreateEvent} className="space-y-6">
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-ink">Event or Club Title</label>
                <input
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setSlug(
                      e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, "-")
                        .replace(/(^-|-$)/g, "")
                    );
                  }}
                  required
                  className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink">URL Slug</label>
                <input
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  required
                  className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 font-data text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink">Sport Type</label>
                <select
                  value={sportType}
                  onChange={(e) => setSportType(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  <option value="run_club">Weekly / Monthly Run Club</option>
                  <option value="running">Marathon / Timed Race</option>
                  <option value="cycling">Cycling Ride / Cyclothon</option>
                  <option value="trek">Weekend Trek</option>
                  <option value="pickleball">Pickleball Tournament</option>
                  <option value="badminton">Badminton Tournament</option>
                  <option value="turf_cricket">Turf Cricket</option>
                  <option value="turf_football">Turf Football</option>
                  <option value="other">Other Local Sport</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-ink">Event Format</label>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  <option value="club_meetup">Recurring Club Meetup</option>
                  <option value="race">Timed Race</option>
                  <option value="tournament">Sports Tournament</option>
                  <option value="workshop">Workshop / Clinic</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-ink">Dehradun Venue</label>
              <input
                value={venueName}
                onChange={(e) => setVenueName(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
              />
            </div>

            <div className="grid gap-5 border-t border-hairline pt-6 sm:grid-cols-3">
              <div>
                <label className="block text-sm font-medium text-ink">Primary Category</label>
                <input
                  value={categoryName}
                  onChange={(e) => setCategoryName(e.target.value)}
                  required
                  className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink">Price (₹ INR, 0 = Free)</label>
                <input
                  type="number"
                  min={0}
                  value={priceInr}
                  onChange={(e) => setPriceInr(e.target.value)}
                  required
                  className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 font-data text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink">Slot Capacity</label>
                <input
                  type="number"
                  min={1}
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                  required
                  className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 font-data text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-5 border-t border-hairline pt-6 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-ink">
                  Optional Checkout Add-On (shown in Expo Kit Checklist)
                </label>
                <input
                  value={addonName}
                  onChange={(e) => setAddonName(e.target.value)}
                  placeholder="Race T-Shirt / Coffee Pass / Mussoorie Shuttle"
                  className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink">Add-On Price (₹ INR)</label>
                <input
                  type="number"
                  min={0}
                  value={addonPriceInr}
                  onChange={(e) => setAddonPriceInr(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 font-data text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            {eventResult && (
              <div className="rounded-lg border border-hairline bg-subtle px-4 py-3 text-sm text-ink">
                {eventResult}
              </div>
            )}

            <button
              type="submit"
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-ink px-5 text-sm font-semibold text-ink-inverse hover:opacity-90"
            >
              <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />
              <span>Save &amp; Publish Event</span>
            </button>
          </form>
        )}

        {activeTab === "vouchers" && (
          <form onSubmit={handleGenerateVouchers} className="space-y-6">
            <p className="text-sm text-ink-muted">
              Generate single-use 100% off voucher codes for Dehradun colleges (UPES, Graphic Era,
              DIT) or corporate sponsors in one click.
            </p>
            <div className="grid gap-5 sm:grid-cols-3">
              <div>
                <label className="block text-sm font-medium text-ink">Code Prefix</label>
                <input
                  value={voucherPrefix}
                  onChange={(e) => setVoucherPrefix(e.target.value)}
                  maxLength={10}
                  required
                  className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 font-data text-sm uppercase text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink">Batch Label</label>
                <input
                  value={voucherBatchLabel}
                  onChange={(e) => setVoucherBatchLabel(e.target.value)}
                  required
                  className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink">Number of Codes</label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={voucherCount}
                  onChange={(e) => setVoucherCount(e.target.value)}
                  required
                  className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 font-data text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
            </div>
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-5 text-sm font-semibold text-white hover:bg-accent-hover"
            >
              Generate Voucher Batch
            </button>

            {generatedCodes.length > 0 && (
              <div className="rounded-xl border border-hairline bg-canvas p-4">
                <p className="font-data text-xs font-medium uppercase text-ink-muted">
                  Generated {generatedCodes.length} Single-Use Codes
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2 font-data text-xs text-ink sm:grid-cols-5">
                  {generatedCodes.map((c) => (
                    <span
                      key={c}
                      className="rounded-md border border-hairline bg-surface px-2.5 py-1.5 text-center"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </form>
        )}

        {activeTab === "csv" && (
          <form onSubmit={handleImportCsv} className="space-y-5">
            <p className="text-sm text-ink-muted">
              Paste a Townscript attendee export or standard CSV (`Attendee Name, Email Id, Phone
              Number, Ticket Name, T-Shirt Size`) to validate and bulk-import participants.
            </p>
            <textarea
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="w-full rounded-lg border border-hairline bg-canvas p-3.5 font-data text-xs text-ink focus:border-accent focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex h-10 items-center rounded-lg bg-accent px-5 text-sm font-semibold text-white hover:bg-accent-hover"
            >
              Validate &amp; Preview CSV
            </button>

            {csvResult && (
              <div className="rounded-xl border border-hairline bg-canvas p-4 text-sm">
                <p className="font-semibold text-ink">
                  Parsed {csvResult.importedCount} valid participant(s) ({csvResult.errorCount}{" "}
                  error(s)).
                </p>
                <ul className="mt-3 divide-y divide-hairline">
                  {csvResult.preview.map((row) => (
                    <li key={row.email} className="flex items-center justify-between py-2 text-xs">
                      <span className="font-medium text-ink">
                        {row.name} ({row.email})
                      </span>
                      <span className="font-data text-ink-muted">{row.categoryName}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </form>
        )}

        {activeTab === "kyc" && (
          <form onSubmit={handleSubmitKyc} className="space-y-5">
            <p className="text-sm text-ink-muted">
              Free weekly run clubs publish immediately. Submit PAN and bank details once to unlock
              paid Razorpay bookings and T+2 settlements.
            </p>
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-ink">Organization / Club Name</label>
                <input
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  required
                  className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink">Microsite Slug (`/o/slug`)</label>
                <input
                  value={orgSlug}
                  onChange={(e) => setOrgSlug(e.target.value)}
                  required
                  className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 font-data text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink">PAN Number</label>
                <input
                  value={pan}
                  onChange={(e) => setPan(e.target.value.toUpperCase())}
                  required
                  className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 font-data text-sm uppercase text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink">Bank IFSC Code</label>
                <input
                  value={ifsc}
                  onChange={(e) => setIfsc(e.target.value.toUpperCase())}
                  required
                  className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 font-data text-sm uppercase text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink">Bank Account Number</label>
                <input
                  value={accountNum}
                  onChange={(e) => setAccountNum(e.target.value)}
                  required
                  className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 font-data text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink">Support Email</label>
                <input
                  type="email"
                  value={supportEmail}
                  onChange={(e) => setSupportEmail(e.target.value)}
                  required
                  className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink">Support Phone</label>
                <input
                  value={supportPhone}
                  onChange={(e) => setSupportPhone(e.target.value)}
                  required
                  className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 font-data text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            {kycResult && (
              <div className="rounded-lg border border-hairline bg-subtle px-4 py-3 text-sm text-ink">
                {kycResult}
              </div>
            )}

            <button
              type="submit"
              className="inline-flex h-11 items-center rounded-lg bg-ink px-5 text-sm font-semibold text-ink-inverse hover:opacity-90"
            >
              Submit KYC for Admin Verification
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
