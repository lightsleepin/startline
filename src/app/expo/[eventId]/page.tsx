"use client";

import { use, useCallback, useEffect, useReducer, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  CloudUpload,
  QrCode,
  Wifi,
  WifiOff,
} from "lucide-react";
import { expoMachineReducer, initialExpoMachineState } from "@/lib/state-machines";
import { parseScannedQrCode } from "@/lib/calendar";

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

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<{ rawValue?: string }[]>;
}

export default function OfflineExpoCheckInPage(props: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = use(props.params);
  const storageKey = `startline-expo-manifest:${eventId}`;

  const [manifest, setManifest] = useState<ManifestParticipant[]>(INITIAL_MANIFEST);
  const [scanInput, setScanInput] = useState("");
  const [pendingQueue, setPendingQueue] = useState<
    { registrationCode: string; scannedAtIso: string }[]
  >([]);
  const [machine, dispatch] = useReducer(expoMachineReducer, initialExpoMachineState);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    dispatch({
      type: "SET_CONNECTIVITY",
      connectivity: navigator.onLine ? "online" : "offline",
      queueLength: pendingQueue.length,
    });
    const onOnline = () =>
      dispatch({ type: "SET_CONNECTIVITY", connectivity: "online", queueLength: pendingQueue.length });
    const onOffline = () =>
      dispatch({ type: "SET_CONNECTIVITY", connectivity: "offline", queueLength: pendingQueue.length });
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
  }, [storageKey, pendingQueue.length]);

  const stopCamera = useCallback(() => {
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    dispatch({ type: "CAMERA_STOP" });
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  const handleCheckIn = useCallback(
    (codeRaw: string) => {
      const code = parseScannedQrCode(codeRaw);
      if (!code) return;

      setManifest((prev) => {
        const target = prev.find((p) => p.registrationCode === code || p.bibNumber === code);
        if (!target) {
          dispatch({
            type: "CHECKIN_RECORDED",
            tone: "warn",
            message: `No participant found for "${code}".`,
            queued: false,
          });
          return prev;
        }
        if (target.checkedInAt) {
          dispatch({
            type: "CHECKIN_RECORDED",
            tone: "warn",
            message: `Duplicate scan blocked: ${target.name} (${target.bibNumber}) already checked in at ${target.checkedInAt}.`,
            queued: false,
          });
          return prev;
        }

        const nowIso = new Date().toISOString();
        const updated = prev.map((p) =>
          p.registrationCode === target.registrationCode ? { ...p, checkedInAt: nowIso } : p
        );
        try {
          localStorage.setItem(storageKey, JSON.stringify(updated));
        } catch {
          // Ignore quota errors
        }
        setPendingQueue((q) => [...q, { registrationCode: target.registrationCode, scannedAtIso: nowIso }]);
        dispatch({
          type: "CHECKIN_RECORDED",
          tone: "ok",
          message: `Checked in ${target.name} · Hand over BIB #${target.bibNumber} + Size ${target.tshirtSize}${
            target.addons.length ? ` + ${target.addons.join(", ")}` : ""
          }.`,
          queued: true,
        });
        setScanInput("");
        return updated;
      });
    },
    [storageKey]
  );

  async function startCameraScanner() {
    dispatch({ type: "CAMERA_START" });
    if (!navigator.mediaDevices?.getUserMedia) {
      dispatch({
        type: "CAMERA_FAILED",
        message: "Camera API unavailable on this browser. Use the manual QR/BIB input below.",
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      dispatch({ type: "CAMERA_READY", message: "Live QR camera active. Point at runner pass." });

      requestAnimationFrame(() => {
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        video.play().catch(() => {});

        const DetectorCtor = (
          window as unknown as {
            BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike;
          }
        ).BarcodeDetector;

        if (!DetectorCtor) {
          dispatch({
            type: "CAMERA_FAILED",
            message:
              "Camera active, but native BarcodeDetector is unsupported in this browser. Enter Registration Code or BIB below.",
          });
          return;
        }

        const detector = new DetectorCtor({ formats: ["qr_code"] });
        let lastDetected = "";

        const scanLoop = async () => {
          if (!videoRef.current || !streamRef.current) return;
          try {
            const barcodes = await detector.detect(videoRef.current);
            const raw = barcodes[0]?.rawValue;
            if (raw && raw !== lastDetected) {
              lastDetected = raw;
              handleCheckIn(raw);
            }
          } catch {
            // Frame not ready yet
          }
          rafRef.current = requestAnimationFrame(scanLoop);
        };
        rafRef.current = requestAnimationFrame(scanLoop);
      });
    } catch {
      dispatch({
        type: "CAMERA_FAILED",
        message: "Camera permission denied. Enter Registration Code or BIB manually below.",
      });
    }
  }

  async function handleSyncQueue() {
    if (pendingQueue.length === 0 || machine.sync === "syncing") return;
    dispatch({ type: "SYNC_START" });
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
        dispatch({
          type: "SYNC_SUCCEEDED",
          message: `Synced ${count} check-in(s) to Startline server.`,
        });
      } else {
        dispatch({
          type: "SYNC_FAILED",
          message: `Server returned ${res.status}. Scans stay safely queued locally for retry.`,
        });
      }
    } catch {
      dispatch({
        type: "SYNC_FAILED",
        message: "Offline — scans stay safely queued locally until signal returns.",
      });
    }
  }

  const cameraActive = machine.scanner === "camera_active";

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-[-0.025em] text-ink sm:text-3xl">
            BIB Expo &amp; Club Check-In Scanner
          </h1>
          <p className="mt-1 font-data text-xs text-ink-muted">
            OFFLINE-FIRST PWA · LIVE CAMERA + MANUAL FALLBACK · {eventId.toUpperCase()}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={machine.scanner === "camera_starting"}
            onClick={cameraActive ? stopCamera : startCameraScanner}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 font-data text-xs font-medium text-ink hover:bg-subtle disabled:opacity-60"
          >
            {cameraActive ? (
              <>
                <CameraOff className="h-3.5 w-3.5 text-[var(--status-danger)]" strokeWidth={2} />
                <span>STOP CAMERA</span>
              </>
            ) : (
              <>
                <Camera className="h-3.5 w-3.5 text-accent" strokeWidth={2} />
                <span>
                  {machine.scanner === "camera_starting" ? "STARTING..." : "LIVE QR CAMERA"}
                </span>
              </>
            )}
          </button>

          <span
            data-machine-connectivity={machine.connectivity}
            className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 py-1.5 font-data text-xs text-ink"
          >
            {machine.connectivity === "online" ? (
              <>
                <Wifi className="h-3.5 w-3.5 text-[var(--status-open)]" strokeWidth={2} />
                <span>ONLINE</span>
              </>
            ) : (
              <>
                <WifiOff className="h-3.5 w-3.5 text-[var(--status-warn)]" strokeWidth={2} />
                <span>OFFLINE</span>
              </>
            )}
          </span>

          <span
            data-machine-sync={machine.sync}
            className="inline-flex items-center rounded-lg border border-hairline bg-subtle px-2.5 py-1.5 font-data text-[11px] font-semibold uppercase text-ink-muted"
          >
            SYNC · {machine.sync.replace("_", " ")}
          </span>

          {pendingQueue.length > 0 && (
            <button
              type="button"
              disabled={machine.sync === "syncing"}
              onClick={handleSyncQueue}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3 font-data text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
            >
              <CloudUpload className="h-3.5 w-3.5" strokeWidth={2} />
              <span>
                {machine.sync === "syncing"
                  ? "SYNCING..."
                  : machine.sync === "sync_error"
                    ? `RETRY SYNC (${pendingQueue.length})`
                    : `SYNC (${pendingQueue.length})`}
              </span>
            </button>
          )}
        </div>
      </div>

      {cameraActive && (
        <div className="mt-5 overflow-hidden rounded-2xl border border-hairline bg-ink">
          <video
            ref={videoRef}
            playsInline
            muted
            className="aspect-video w-full object-cover"
          />
        </div>
      )}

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

      {machine.banner && (
        <div
          role="status"
          className={`mt-4 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
            machine.banner.tone === "ok"
              ? "border-[var(--status-open)]/30 bg-[var(--status-open)]/10 text-ink"
              : "border-[var(--status-warn)]/30 bg-[var(--status-warn)]/10 text-ink"
          }`}
        >
          {machine.banner.tone === "ok" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-open)]" strokeWidth={2} />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-warn)]" strokeWidth={2} />
          )}
          <span>{machine.banner.text}</span>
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
