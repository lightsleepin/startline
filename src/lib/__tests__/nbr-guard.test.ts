import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
// @ts-expect-error -- ESM JS script shared between CLI and Vitest
import { auditImages, auditDrizzleQueries, auditClientImports, auditNextBuild } from "../../../scripts/nbr-audit.mjs";

const ROOT_DIR = path.resolve(__dirname, "../../..");
const hasNextBuild = fs.existsSync(path.join(ROOT_DIR, ".next", "app-build-manifest.json"));

describe("NBR (Neon Byte Reduction) Permanent Regression Guardrails", () => {
  it("enforces WebP/AVIF formats and strict byte budgets on public/images", () => {
    const res = auditImages(ROOT_DIR);
    expect(res.violations).toEqual([]);
    expect(res.ok).toBe(true);
  });

  it("forbids unbounded Neon SELECT *, bare RETURNING *, and whole-table alias projections", () => {
    const res = auditDrizzleQueries(ROOT_DIR);
    expect(res.violations).toEqual([]);
    expect(res.ok).toBe(true);
  });

  it("forbids server DB / Drizzle / Neon imports inside 'use client' modules", () => {
    const res = auditClientImports(ROOT_DIR);
    expect(res.violations).toEqual([]);
    expect(res.ok).toBe(true);
  });

  it.skipIf(!hasNextBuild)("enforces .next client bundle byte budgets and zero DB chunk leaks", () => {
    const res = auditNextBuild(ROOT_DIR, { requireBuild: true });
    expect(res.violations).toEqual([]);
    expect(res.ok).toBe(true);
  });
});
