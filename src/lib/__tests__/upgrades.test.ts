import { describe, it, expect } from "vitest";
import { buildIcsContent, parseScannedQrCode } from "../calendar";
import { generateGstInvoicePdf } from "../invoice";
import { DEHRADUN_FOOTHILLS_GPX, parseGpxXml } from "../gpx";
import { generateKnockoutBracket, recordMatchWinner } from "../brackets";

describe("Production Upgrades: Calendar/QR, GST Invoice PDF, GPX & Tournament Brackets", () => {
  it("builds valid RFC 5545 ICS calendar content and parses Startline QR payloads", () => {
    const ics = buildIcsContent({
      uid: "SL-7HW4P2",
      title: "Dehradun Foothills Half Marathon",
      description: "Bring QR pass",
      location: "Malsi, Dehradun",
      startAt: new Date("2027-01-24T00:00:00.000Z"),
    });
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("SUMMARY:Dehradun Foothills Half Marathon");
    expect(ics).toContain("END:VEVENT");

    expect(parseScannedQrCode("STARTLINE:SL-7HW4P2:dev-foothills-half")).toBe("SL-7HW4P2");
    expect(parseScannedQrCode(" sl-9km2r8 ")).toBe("SL-9KM2R8");
  });

  it("generates a valid Workers-native GST Tax Invoice PDF binary", async () => {
    const pdfBytes = await generateGstInvoicePdf({
      invoiceNumber: "INV-2027-7HW4P2",
      orderNumber: "ORD-7HW4P2",
      issuedDateIst: "28 DEC 2026",
      buyerName: "Aarav Negi",
      buyerEmail: "aarav@doon.in",
      eventName: "Dehradun Foothills Half Marathon",
      categoryName: "21.1K Half Marathon",
      organizerName: "Himalayan Striders",
      placeOfSupply: "Uttarakhand (05)",
      subtotalPaise: 99900,
      addonsPaise: 29900,
      discountPaise: 0,
      platformFeePaise: 2596,
      gstPaise: 467,
      totalPaise: 132863,
    });
    expect(pdfBytes.byteLength).toBeGreaterThan(1000);
    expect(new TextDecoder().decode(pdfBytes.slice(0, 5))).toBe("%PDF-");
  });

  it("parses Dehradun GPX XML route with positive distance and elevation gain", () => {
    const parsed = parseGpxXml(DEHRADUN_FOOTHILLS_GPX);
    expect(parsed.name).toBe("Dehradun Malsi Foothills Loop");
    expect(parsed.points.length).toBe(9);
    expect(parsed.totalDistanceKm).toBeGreaterThan(5);
    expect(parsed.elevationGainM).toBe(195);
    expect(parsed.maxElevationM).toBe(920);
  });

  it("generates knockout brackets with automatic BYE advancement and winner progression", () => {
    const rounds = generateKnockoutBracket(["Pair 1", "Pair 2", "Pair 3", "Pair 4", "Pair 5", "Pair 6"]);
    expect(rounds).toHaveLength(3); // Quarterfinals, Semifinals, Final
    expect(rounds[0].name).toBe("Quarterfinals");
    expect(rounds[2].name).toBe("Final");
    // 6 entrants -> 2 BYEs auto-advanced into Semifinals
    const byeCount = rounds[0].matches.filter((m) => m.score === "BYE").length;
    expect(byeCount).toBe(2);

    const updated = recordMatchWinner(rounds, 0, 0, "Pair 1", "11-7, 11-9");
    expect(updated[0].matches[0].winner).toBe("Pair 1");
    expect(updated[1].matches[0].playerA).toBe("Pair 1");
  });
});
