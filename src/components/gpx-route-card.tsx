"use client";

import { useMemo, useState } from "react";
import { Download, Mountain, Route, Upload } from "lucide-react";
import { DEHRADUN_FOOTHILLS_GPX, parseGpxXml } from "@/lib/gpx";

export function GpxRouteCard({ eventTitle }: { eventTitle: string }) {
  const [gpxXml, setGpxXml] = useState(DEHRADUN_FOOTHILLS_GPX);
  const route = useMemo(() => parseGpxXml(gpxXml), [gpxXml]);

  const { routePolyline, elePolyline, eleArea } = useMemo(() => {
    const pts = route.points;
    if (pts.length < 2) return { routePolyline: "", elePolyline: "", eleArea: "" };

    const lats = pts.map((p) => p.lat);
    const lons = pts.map((p) => p.lon);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLon = Math.min(...lons);
    const maxLon = Math.max(...lons);
    const latSpan = Math.max(0.0001, maxLat - minLat);
    const lonSpan = Math.max(0.0001, maxLon - minLon);

    const routePts = pts.map((p) => {
      const x = 16 + ((p.lon - minLon) / lonSpan) * 268;
      const y = 144 - ((p.lat - minLat) / latSpan) * 128;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });

    const maxKm = Math.max(0.01, route.totalDistanceKm);
    const eleSpan = Math.max(10, route.maxElevationM - route.minElevationM);
    const eleCoords = pts.map((p) => {
      const x = 12 + (p.cumulativeKm / maxKm) * 276;
      const y = 136 - ((p.ele - route.minElevationM) / eleSpan) * 112;
      return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
    });

    const eleLine = eleCoords.map((c) => `${c.x},${c.y}`).join(" ");
    const first = eleCoords[0];
    const last = eleCoords[eleCoords.length - 1];
    const area = `${first.x},144 ${eleLine} ${last.x},144`;

    return { routePolyline: routePts.join(" "), elePolyline: eleLine, eleArea: area };
  }, [route]);

  function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    file.text().then((text) => {
      if (text.includes("<trkpt")) setGpxXml(text);
    });
  }

  function handleDownload() {
    const blob = new Blob([gpxXml], { type: "application/gpx+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${eventTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.gpx`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="mt-8 border-t border-hairline pt-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold text-ink">
          Course GPX Map &amp; Elevation Profile
        </h2>
        <div className="flex items-center gap-2">
          <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 text-xs font-medium text-ink hover:bg-subtle">
            <Upload className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.75} />
            <span>Preview .GPX</span>
            <input type="file" accept=".gpx,application/gpx+xml" onChange={handleUpload} className="sr-only" />
          </label>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 text-xs font-medium text-accent hover:bg-subtle"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Download GPX</span>
          </button>
        </div>
      </div>

      <div className="mt-4 grid gap-4 rounded-2xl border border-hairline bg-surface p-5 sm:grid-cols-2">
        <div>
          <div className="flex items-center justify-between font-data text-[11px] text-ink-muted">
            <span className="inline-flex items-center gap-1">
              <Route className="h-3.5 w-3.5 text-accent" strokeWidth={1.75} />
              GPS COURSE LOOP
            </span>
            <span>{route.totalDistanceKm} KM</span>
          </div>
          <svg
            viewBox="0 0 300 160"
            role="img"
            aria-label={`Course map for ${route.name}`}
            className="mt-3 w-full rounded-xl border border-hairline bg-canvas"
          >
            <polyline
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={routePolyline}
            />
          </svg>
        </div>

        <div>
          <div className="flex items-center justify-between font-data text-[11px] text-ink-muted">
            <span className="inline-flex items-center gap-1">
              <Mountain className="h-3.5 w-3.5 text-accent" strokeWidth={1.75} />
              ELEVATION PROFILE
            </span>
            <span>
              +{route.elevationGainM}M GAIN · MAX {route.maxElevationM}M
            </span>
          </div>
          <svg
            viewBox="0 0 300 160"
            role="img"
            aria-label={`Elevation chart for ${route.name}`}
            className="mt-3 w-full rounded-xl border border-hairline bg-canvas"
          >
            <polygon points={eleArea} fill="var(--accent-tint)" />
            <polyline
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2"
              strokeLinejoin="round"
              points={elePolyline}
            />
          </svg>
        </div>
      </div>
    </section>
  );
}
