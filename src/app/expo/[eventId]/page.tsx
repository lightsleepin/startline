"use client";

import { use, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, CloudUpload, QrCode, Wifi, WifiOff } from "lucide-react";

interface ManifestParticipant {
  registrationCode: string;
  bibNumber: string;
  name: string;
  category: string;
  tshirtSize: string;
  addons: string[];
  checkedInAt?: string;
}

const INITIAL_MANIFEST: ManifestParticipant[] = [
  {
    registrationCode: "SL-7HW4P2",
    bibNumber: "21-1042",
    name: "Aarav Negi",
    category: "21.1K Half Marathon",
    tshirtSize: "M",
    addons: ["Official Dri-Fit Race Tee", "Clock Tower → Malsi Shuttle"],
  },
  {
    registrationCode: "SL-9KM2R8",
    bibNumber: "10-2019",
    name: "Meera Rawat",
    category: "10K Timed Foothills Run",
    tshirtSize: "S",
    addons: ["Post-Run Coffee Pass"],
  },
  {
    registrationCode: "SL-4NP6V3",
    bibNumber: "05-3088",
    name: "Kabir Bisht",
    category: "5K Fun & Youth Run",
    tshirtSize: "L",
    addons: [],
  },
];

export default function OfflineExpoCheckInPage(props: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = use(props.params);
  const storageKey = `startline-expo-manifest:${eventId}`;

  const [manifest, setManifest] = useState<ManifestParticipant[]>(INITIAL_MANIFEST);
  const [scanInput, setScanInput] = useState("");
  const [online, setOnline] = useState(true);
  const [pendingQueue, setPendingQueue] = useState<
    { registrationCode: string; scannedAtIso: string }[]
  >([]);
  const [banner, setBanner] = useState<{ tone: "ok" | "warn"; text: string } | null>(null);

  useEffect(() => {
    setOnline(navigator.onLine);
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    try {
      const cached = localStorage.getItem(storageKey);
      if (cached) setManifest(JSON.parse(cached) as ManifestParticipant[]);
    } catch {
      // Ignore storage errors
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [storageKey]);

  function persistManifest(next: ManifestParticipant[]) {
    setManifest(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }

  function handleCheckIn(codeRaw: string) {
    const code = codeRaw.trim().toUpperCase();
    if (!code) return;

    const target = manifest.find(
      (p) => p.registrationCode === code || p.bibNumber === code
    );
    if (!target) {
      setBanner({ tone: "warn", text: `No participant found for "${code}".` });
      return;
    }

    if (target.checkedInAt) {
      setBanner({
        tone: "warn",
        text: `Duplicate scan blocked: ${target.name} (${target.bibNumber}) already checked in at ${target.checkedInAt}.`,
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const updated = manifest.map((p) =>
      p.registrationCode === target.registrationCode ? { ...p, checkedInAt: nowIso } : p
    );
    persistManifest(updated);
    setPendingQueue((prev) => [...prev, { registrationCode: target.registrationCode, scannedAtIso: nowIso }]);
    setBanner({
      tone: "ok",
      text: `Checked in ${target.name} · Hand over BIB #${target.bibNumber} + Size ${target.tshirtSize}${
        target.addons.length ? ` + ${target.addons.join(", ")}` : ""
      }.`,
    });
    setScanInput("");
  }

  async function handleSyncQueue() {
    if (pendingQueue.length === 0) return;
    try {
      const res = await fetch(`/api/expo/${eventId}/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          volunteerName: "Expo Desk Volunteer",
          scans: pendingQueue,
        }),
      });
      if (res.ok) {
        const count = pendingQueue.length;
        setPendingQueue([]);
        setBanner({ tone: "ok", text: `Synced ${count} check-in(s) to Startline server.` });
      }
    } catch {
      setBanner({ tone: "warn", text: "Offline — scans stay safely queued locally until signal returns." });
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-[-0.025em] text-ink sm:text-3xl">
            BIB Expo &amp; Club Check-In Scanner
          </h1>
          <p className="mt-1 font-data text-xs text-ink-muted">
            OFFLINE-FIRST PWA · EVENT {eventId.toUpperCase()}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 py-1.5 font-data text-xs text-ink">
            {online ? (
              <>
                <Wifi className="h-3.5 w-3.5 text-[var(--status-open)]" strokeWidth={2} />
                <span>ONLINE</span>
              </>
            ) : (
              <>
                <WifiOff className="h-3.5 w-3.5 text-[var(--status-warn)]" strokeWidth={2} />
                <span>OFFLINE MODE</span>
              </>
            )}
          </span>
          {pendingQueue.length > 0 && (
            <button
              type="button"
              onClick={handleSyncQueue}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3 font-data text-xs font-semibold text-white hover:bg-accent-hover"
            >
              <CloudUpload className="h-3.5 w-3.5" strokeWidth={2} />
              <span>SYNC ({pendingQueue.length})</span>
            </button>
          )}
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleCheckIn(scanInput);
        }}
        className="mt-6 flex gap-2.5 rounded-2xl border border-hairline bg-surface p-4 shadow-[var(--shadow-card)]"
      >
        <div className="relative flex-1">
          <QrCode
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            strokeWidth={1.75}
          />
          <input
            value={scanInput}
            onChange={(e) => setScanInput(e.target.value)}
            placeholder="Scan QR or enter Registration Code / BIB (e.g. SL-7HW4P2)"
            className="w-full rounded-lg border border-hairline bg-canvas py-2.5 pl-10 pr-3.5 font-data text-sm uppercase text-ink focus:border-accent focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="shrink-0 rounded-lg bg-ink px-5 text-sm font-semibold text-ink-inverse hover:opacity-90"
        >
          Check In
        </button>
      </form>

      {banner && (
        <div
          role="status"
          className={`mt-4 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
            banner.tone === "ok"
              ? "border-[var(--status-open)]/30 bg-[var(--status-open)]/10 text-ink"
              : "border-[var(--status-warn)]/30 bg-[var(--status-warn)]/10 text-ink"
          }`}
        >
          {banner.tone === "ok" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-open)]" strokeWidth={2} />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-warn)]" strokeWidth={2} />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      <div className="mt-6 overflow-hidden rounded-2xl border border-hairline bg-surface">
        <div className="border-b border-hairline bg-subtle px-5 py-3 font-data text-xs font-medium text-ink-muted">
          CACHED PARTICIPANT MANIFEST ({manifest.length})
        </div>
        <ul className="divide-y divide-hairline">
          {manifest.map((p) => (
            <li
              key={p.registrationCode}
              className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
            >
              <div>
                <p className="font-display text-sm font-bold text-ink">
                  {p.name}{" "}
                  <span className="font-data text-xs font-medium text-ink-muted">
                    · BIB {p.bibNumber} · {p.registrationCode}
                  </span>
                </p>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {p.category} · Kit: Size {p.tshirtSize}
                  {p.addons.length > 0 ? ` + ${p.addons.join(", ")}` : ""}
                </p>
              </div>
              {p.checkedInAt ? (
                <span className="inline-flex items-center gap-1 font-data text-xs font-semibold text-[var(--status-open)]">
                  <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
                  CHECKED IN
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => handleCheckIn(p.registrationCode)}
                  className="inline-flex h-8 items-center self-start rounded-lg border border-hairline bg-canvas px-3 text-xs font-semibold text-ink hover:bg-subtle sm:self-auto"
                >
                  Mark Kit Collected
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
