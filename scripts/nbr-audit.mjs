import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { pathToFileURL } from "node:url";

export const NBR_LIMITS = {
  allowedImageExts: new Set([".webp", ".avif"]),
  maxImageBytes: 100 * 1024, // 100 KB per image
  maxTotalImagesBytes: 300 * 1024, // 300 KB total public/images
  maxFirstLoadJsGz: 145 * 1024, // 145 KB gz per route
  maxRouteOnlyJsGz: 30 * 1024, // 30 KB gz route-specific JS
  maxCssGz: 20 * 1024, // 20 KB gz total CSS
  maxFontsRaw: 200 * 1024, // 200 KB total fonts
};

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

export function auditImages(rootDir) {
  const imgDir = path.join(rootDir, "public", "images");
  const files = walkFiles(imgDir);
  const violations = [];
  let totalBytes = 0;

  for (const file of files) {
    const ext = path.extname(file).toLowerCase();
    const size = fs.statSync(file).size;
    totalBytes += size;
    const rel = path.relative(rootDir, file);
    if (!NBR_LIMITS.allowedImageExts.has(ext)) {
      violations.push(`${rel}: disallowed image format "${ext}" (use .webp or .avif)`);
    }
    if (size > NBR_LIMITS.maxImageBytes) {
      violations.push(`${rel}: ${size} B exceeds per-image cap (${NBR_LIMITS.maxImageBytes} B)`);
    }
  }

  if (totalBytes > NBR_LIMITS.maxTotalImagesBytes) {
    violations.push(
      `public/images total ${totalBytes} B exceeds cap (${NBR_LIMITS.maxTotalImagesBytes} B)`
    );
  }

  return { ok: violations.length === 0, fileCount: files.length, totalBytes, violations };
}

function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/\/\/[^\n]*/g, "");
}

const WHOLE_TABLE_NAMES =
  "users|events|orders|registrations|organizers|eventCategories|checkoutHolds|webhookEvents|timingResults|certificates|coupons|cities|auditLogs";
const WHOLE_TABLE_RE = new RegExp(
  `\\.select\\(\\s*\\{[^}]*:\\s*(?:${WHOLE_TABLE_NAMES})\\s*[,}]`,
  "g"
);

export function auditDrizzleQueries(rootDir) {
  const srcDir = path.join(rootDir, "src");
  const files = walkFiles(srcDir).filter(
    (f) => /\.(ts|tsx)$/.test(f) && !f.includes("__tests__") && !f.endsWith(".test.ts")
  );
  const violations = [];

  for (const file of files) {
    const raw = fs.readFileSync(file, "utf8");
    if (!raw.includes("@/db") && !raw.includes("drizzle-orm")) continue;

    const clean = stripComments(raw);
    const rel = path.relative(rootDir, file);
    const rawLines = raw.split("\n");

    const checkPattern = (regex, label) => {
      regex.lastIndex = 0;
      let m;
      while ((m = regex.exec(clean)) !== null) {
        const lineNum = clean.slice(0, m.index).split("\n").length;
        const prevLine = rawLines[lineNum - 2] ?? "";
        if (/nbr-ignore-next-line:\s*\S+/.test(prevLine)) continue;
        violations.push(`${rel}:${lineNum}: ${label}`);
      }
    };

    checkPattern(/\.select\(\s*\)/g, "bare .select() (SELECT *) forbidden — project explicit columns");
    checkPattern(/\.returning\(\s*\)/g, "bare .returning() (RETURNING *) forbidden — project explicit columns");
    checkPattern(WHOLE_TABLE_RE, "whole-table alias in .select({ ... }) forbidden — project explicit columns");
  }

  return { ok: violations.length === 0, violations };
}

export function auditClientImports(rootDir) {
  const srcDir = path.join(rootDir, "src");
  const files = walkFiles(srcDir).filter((f) => /\.(ts|tsx)$/.test(f));
  const violations = [];

  for (const file of files) {
    const raw = fs.readFileSync(file, "utf8");
    const stripped = stripComments(raw).trimStart();
    if (!/^["']use client["']\s*;?/.test(stripped)) continue;

    const rel = path.relative(rootDir, file);
    const importRe =
      /import\s+(?!type\b)[\s\S]*?from\s+["']([^"']+)["']|require\(\s*["']([^"']+)["']\s*\)|import\(\s*["']([^"']+)["']\s*\)/g;
    let m;
    while ((m = importRe.exec(stripped)) !== null) {
      const target = m[1] || m[2] || m[3] || "";
      if (
        target === "@/db" ||
        target.startsWith("@/db/") ||
        target === "drizzle-orm" ||
        target.startsWith("drizzle-orm/") ||
        target.startsWith("@neondatabase/") ||
        target.includes("/db/")
      ) {
        violations.push(`${rel}: "use client" module imports server DB package "${target}"`);
      }
    }
  }

  return { ok: violations.length === 0, violations };
}

export function auditNextBuild(rootDir, { requireBuild = false } = {}) {
  const nextDir = path.join(rootDir, ".next");
  const manifestPath = path.join(nextDir, "app-build-manifest.json");
  if (!fs.existsSync(manifestPath)) {
    return {
      ok: !requireBuild,
      skipped: !requireBuild,
      violations: requireBuild ? [".next/app-build-manifest.json missing (run npm run build first)"] : [],
      summary: null,
    };
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const pages = manifest.pages ?? {};
  const layoutChunks = new Set(pages["/layout"] ?? []);
  const gzCache = new Map();

  const getGzSize = (relChunk) => {
    if (gzCache.has(relChunk)) return gzCache.get(relChunk);
    const full = path.join(nextDir, relChunk);
    if (!fs.existsSync(full)) return 0;
    const size = zlib.gzipSync(fs.readFileSync(full)).byteLength;
    gzCache.set(relChunk, size);
    return size;
  };

  const violations = [];
  let maxFirstLoadGz = 0;
  let maxRouteOnlyGz = 0;

  for (const [route, chunks] of Object.entries(pages)) {
    if (route.startsWith("/api/") || route === "/_not-found/page") continue;
    const jsChunks = chunks.filter((c) => c.endsWith(".js"));
    const firstLoadGz = jsChunks.reduce((sum, c) => sum + getGzSize(c), 0);
    const routeOnlyGz = jsChunks
      .filter((c) => !layoutChunks.has(c))
      .reduce((sum, c) => sum + getGzSize(c), 0);

    if (firstLoadGz > maxFirstLoadGz) maxFirstLoadGz = firstLoadGz;
    if (routeOnlyGz > maxRouteOnlyGz) maxRouteOnlyGz = routeOnlyGz;

    if (firstLoadGz > NBR_LIMITS.maxFirstLoadJsGz) {
      violations.push(
        `Route ${route}: First Load JS ${firstLoadGz} B gz exceeds cap (${NBR_LIMITS.maxFirstLoadJsGz} B)`
      );
    }
    if (routeOnlyGz > NBR_LIMITS.maxRouteOnlyJsGz) {
      violations.push(
        `Route ${route}: Route-only JS ${routeOnlyGz} B gz exceeds cap (${NBR_LIMITS.maxRouteOnlyJsGz} B)`
      );
    }
  }

  // Transitive chunk leak scan for Neon/Drizzle in client chunks
  const chunkFiles = walkFiles(path.join(nextDir, "static", "chunks")).filter((f) =>
    f.endsWith(".js")
  );
  for (const chunk of chunkFiles) {
    const text = fs.readFileSync(chunk, "utf8");
    if (text.includes("@neondatabase/serverless") || text.includes("drizzle-orm/pg-core")) {
      violations.push(
        `${path.relative(rootDir, chunk)}: contains leaked Neon/Drizzle runtime code in client bundle`
      );
    }
  }

  // CSS & Fonts totals
  const cssFiles = walkFiles(path.join(nextDir, "static", "css")).filter((f) => f.endsWith(".css"));
  const totalCssGz = cssFiles.reduce(
    (sum, f) => sum + zlib.gzipSync(fs.readFileSync(f)).byteLength,
    0
  );
  if (totalCssGz > NBR_LIMITS.maxCssGz) {
    violations.push(`Total CSS ${totalCssGz} B gz exceeds cap (${NBR_LIMITS.maxCssGz} B)`);
  }

  const fontFiles = walkFiles(path.join(nextDir, "static", "media")).filter((f) =>
    f.endsWith(".woff2")
  );
  const totalFontsRaw = fontFiles.reduce((sum, f) => sum + fs.statSync(f).size, 0);
  if (totalFontsRaw > NBR_LIMITS.maxFontsRaw) {
    violations.push(`Total Fonts ${totalFontsRaw} B exceeds cap (${NBR_LIMITS.maxFontsRaw} B)`);
  }

  return {
    ok: violations.length === 0,
    skipped: false,
    violations,
    summary: { maxFirstLoadGz, maxRouteOnlyGz, totalCssGz, totalFontsRaw },
  };
}

export function runAllNbrAudits(rootDir, opts = {}) {
  const images = auditImages(rootDir);
  const drizzle = auditDrizzleQueries(rootDir);
  const clientImports = auditClientImports(rootDir);
  const nextBuild = auditNextBuild(rootDir, opts);
  const violations = [
    ...images.violations,
    ...drizzle.violations,
    ...clientImports.violations,
    ...nextBuild.violations,
  ];
  return { ok: violations.length === 0, images, drizzle, clientImports, nextBuild, violations };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const requireBuild = process.argv.includes("--require-build");
  const asJson = process.argv.includes("--json");
  const rootDir = process.cwd();
  const report = runAllNbrAudits(rootDir, { requireBuild });

  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`NBR Wire-Byte Audit (${rootDir})`);
    console.log(`  Images: ${report.images.fileCount} files, ${report.images.totalBytes} B total`);
    console.log(`  Drizzle/Neon hygiene: ${report.drizzle.ok ? "PASS" : "FAIL"}`);
    console.log(`  Client DB isolation: ${report.clientImports.ok ? "PASS" : "FAIL"}`);
    if (report.nextBuild.summary) {
      const s = report.nextBuild.summary;
      console.log(
        `  Next Build: max First Load ${(s.maxFirstLoadGz / 1024).toFixed(1)} KB gz, max Route JS ${(s.maxRouteOnlyGz / 1024).toFixed(1)} KB gz, CSS ${(s.totalCssGz / 1024).toFixed(1)} KB gz, Fonts ${(s.totalFontsRaw / 1024).toFixed(1)} KB`
      );
    }
    if (!report.ok) {
      console.error("\nNBR Violations:");
      for (const v of report.violations) console.error(`  - ${v}`);
    } else {
      console.log("\nAll NBR wire-byte budgets PASSED.");
    }
  }
  process.exit(report.ok ? 0 : 1);
}
