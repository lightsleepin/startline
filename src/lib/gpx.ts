export interface GpxPoint {
  lat: number;
  lon: number;
  ele: number;
  cumulativeKm: number;
}

export interface ParsedGpxRoute {
  name: string;
  points: GpxPoint[];
  totalDistanceKm: number;
  elevationGainM: number;
  elevationLossM: number;
  minElevationM: number;
  maxElevationM: number;
}

const EARTH_RADIUS_KM = 6371;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function haversineKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h =
    sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLon * sinLon;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

const MAX_GPX_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_GPX_POINTS = 20_000;

/**
 * Pure zero-dependency GPX 1.1 XML parser (100% Cloudflare Workers & browser compatible).
 * Enforces strict size and trackpoint limits to prevent CPU/memory exhaustion.
 */
export function parseGpxXml(xml: string): ParsedGpxRoute {
  if (xml.length > MAX_GPX_BYTES) {
    throw new Error("GPX file exceeds maximum allowed size of 2 MB.");
  }

  const nameMatch = xml.match(/<name>([^<]{1,160})<\/name>/i);
  const name = nameMatch?.[1]?.trim() ?? "Course Route";

  const trkptRegex =
    /<trkpt\s+[^>]*lat=["']([^"']+)["'][^>]*lon=["']([^"']+)["'][^>]*>([\s\S]*?)<\/trkpt>/gi;

  const rawPoints: { lat: number; lon: number; ele: number }[] = [];
  let match: RegExpExecArray | null;
  while ((match = trkptRegex.exec(xml)) !== null) {
    if (rawPoints.length >= MAX_GPX_POINTS) break;
    const lat = Number(match[1]);
    const lon = Number(match[2]);
    const eleMatch = match[3].match(/<ele>([^<]+)<\/ele>/i);
    const ele = eleMatch ? Number(eleMatch[1]) : 0;
    if (!Number.isNaN(lat) && !Number.isNaN(lon)) {
      rawPoints.push({ lat, lon, ele: Number.isNaN(ele) ? 0 : ele });
    }
  }

  let totalDistanceKm = 0;
  let elevationGainM = 0;
  let elevationLossM = 0;
  let minElevationM = rawPoints.length ? rawPoints[0].ele : 0;
  let maxElevationM = rawPoints.length ? rawPoints[0].ele : 0;

  const points: GpxPoint[] = rawPoints.map((pt, i) => {
    if (i > 0) {
      totalDistanceKm += haversineKm(rawPoints[i - 1], pt);
      const dEle = pt.ele - rawPoints[i - 1].ele;
      if (dEle > 0) elevationGainM += dEle;
      else elevationLossM += Math.abs(dEle);
    }
    if (pt.ele < minElevationM) minElevationM = pt.ele;
    if (pt.ele > maxElevationM) maxElevationM = pt.ele;
    return { ...pt, cumulativeKm: totalDistanceKm };
  });

  return {
    name,
    points,
    totalDistanceKm: Math.round(totalDistanceKm * 100) / 100,
    elevationGainM: Math.round(elevationGainM),
    elevationLossM: Math.round(elevationLossM),
    minElevationM: Math.round(minElevationM),
    maxElevationM: Math.round(maxElevationM),
  };
}

/** Authentic Dehradun Malsi → Old Mussoorie Road Foothills Loop sample GPX */
export const DEHRADUN_FOOTHILLS_GPX = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Startline Dehradun">
  <trk>
    <name>Dehradun Malsi Foothills Loop</name>
    <trkseg>
      <trkpt lat="30.3820" lon="78.0750"><ele>725</ele></trkpt>
      <trkpt lat="30.3875" lon="78.0792"><ele>760</ele></trkpt>
      <trkpt lat="30.3940" lon="78.0845"><ele>815</ele></trkpt>
      <trkpt lat="30.4012" lon="78.0890"><ele>882</ele></trkpt>
      <trkpt lat="30.4068" lon="78.0852"><ele>920</ele></trkpt>
      <trkpt lat="30.4045" lon="78.0760"><ele>890</ele></trkpt>
      <trkpt lat="30.3965" lon="78.0715"><ele>810</ele></trkpt>
      <trkpt lat="30.3890" lon="78.0728"><ele>762</ele></trkpt>
      <trkpt lat="30.3820" lon="78.0750"><ele>725</ele></trkpt>
    </trkseg>
  </trk>
</gpx>`;
