import { describe, it, expect } from "vitest";
import { computeRaceRankings, formatDurationMs, formatPace } from "../timing";
import { generateCertificatePdf } from "../certificate";

describe("Milestone 4: Timing Leaderboards & pdf-lib Certificates", () => {
  it("computes overall, gender, and age-group ranks accurately while excluding DNF/DQ", () => {
    const ranked = computeRaceRankings([
      {
        bibNumber: "101",
        participantName: "Aarav",
        gender: "male",
        ageOnRaceDay: 28,
        distanceKm: 10,
        gunTimeMs: 2_600_000,
        netTimeMs: 2_580_000, // 43:00
        status: "ok",
      },
      {
        bibNumber: "102",
        participantName: "Meera",
        gender: "female",
        ageOnRaceDay: 31,
        distanceKm: 10,
        gunTimeMs: 2_720_000,
        netTimeMs: 2_700_000, // 45:00
        status: "ok",
      },
      {
        bibNumber: "103",
        participantName: "Kabir",
        gender: "male",
        ageOnRaceDay: 35,
        distanceKm: 10,
        gunTimeMs: null,
        netTimeMs: null,
        status: "dnf",
      },
    ]);

    const aarav = ranked.find((r) => r.bibNumber === "101")!;
    const meera = ranked.find((r) => r.bibNumber === "102")!;
    const kabir = ranked.find((r) => r.bibNumber === "103")!;

    expect(aarav.overallRank).toBe(1);
    expect(aarav.genderRank).toBe(1);
    expect(aarav.ageGroupLabel).toBe("18–29");
    expect(formatDurationMs(aarav.netTimeMs)).toBe("00:43:00");
    expect(formatPace(aarav.paceSecPerKm)).toBe("4:18 /km");

    expect(meera.overallRank).toBe(2);
    expect(meera.genderRank).toBe(1);
    expect(meera.ageGroupRank).toBe(1);
    expect(meera.ageGroupLabel).toBe("30–39");

    expect(kabir.overallRank).toBeNull();
    expect(kabir.paceSecPerKm).toBeNull();
  });

  it("generates a valid PDF binary certificate on Workers runtime using pdf-lib", async () => {
    const bytes = await generateCertificatePdf({
      participantName: "Aarav Negi",
      eventName: "Dehradun Foothills Half Marathon",
      categoryName: "21.1K Half Marathon",
      bibNumber: "21-1042",
      finishTime: "01:44:28",
      overallRank: "#18 OVERALL",
      eventDateIst: "24 JAN 2027",
      city: "Dehradun",
      verifyHash: "test-hash-1042",
    });

    expect(bytes.byteLength).toBeGreaterThan(1000);
    const header = new TextDecoder().decode(bytes.slice(0, 5));
    expect(header).toBe("%PDF-");
  });
});
