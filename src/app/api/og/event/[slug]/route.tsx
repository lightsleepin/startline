import { ImageResponse } from "next/og";
import { getEventBySlug } from "@/lib/catalog";
import { formatInr } from "@/lib/pricing";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const url = new URL(request.url);
  const runnerName = url.searchParams.get("runner");
  const event = getEventBySlug(slug);

  const title = event?.title ?? "Dehradun Sports & Run Clubs";
  const schedule = event?.scheduleMeta ?? "THIS WEEKEND · DEHRADUN";
  const venue = event?.venueName ?? "Dehradun, Uttarakhand";
  const price = event ? (event.pricePaise === 0 ? "FREE RSVP" : `FROM ${formatInr(event.pricePaise)}`) : "STARTLINE";

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#F8F9FA",
          color: "#0B0D12",
          padding: "64px",
          fontFamily: "sans-serif",
          border: "16px solid #FFFFFF",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", fontSize: 28, fontWeight: 800 }}>
            <span>STARTLINE</span>
            <span style={{ color: "#2563EB" }}>/</span>
            <span style={{ color: "#4B5563", fontWeight: 500 }}>Dehradun</span>
          </div>
          <div
            style={{
              fontSize: 22,
              fontWeight: 700,
              color: "#2563EB",
              letterSpacing: "0.06em",
            }}
          >
            {price}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          {runnerName && (
            <div style={{ fontSize: 26, fontWeight: 600, color: "#2563EB" }}>
              {runnerName} is lined up for
            </div>
          )}
          <div style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.06, letterSpacing: "-0.03em" }}>
            {title}
          </div>
          <div style={{ fontSize: 26, color: "#4B5563" }}>
            {schedule} · {venue}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "2px solid #E5E7EB",
            paddingTop: "24px",
            fontSize: 22,
            color: "#4B5563",
          }}
        >
          <span>Instant UPI Booking · QR Race Pass · E-Certificates</span>
          <span style={{ color: "#0B0D12", fontWeight: 700 }}>startline.in</span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
      },
    }
  );
}
