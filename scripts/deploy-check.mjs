#!/usr/bin/env node
/**
 * Startline Production Deployment Readiness Checker
 * Usage:
 *   node scripts/deploy-check.mjs              # Local pre-flight config & artifact verification
 *   node scripts/deploy-check.mjs --strict-env # Also fail if any production secret env var is unset
 */
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const strictEnv = process.argv.includes("--strict-env");

const REQUIRED_FILES = [
  "wrangler.jsonc",
  "open-next.config.ts",
  "next.config.ts",
  "drizzle.config.ts",
  "src/middleware.ts",
  "src/db/schema.ts",
  "src/db/seed.ts",
  "AGENTS.md",
  "STATE_MACHINES.md",
  "SECURITY-AUDIT-REPORT.md",
  "NBR-REPORT.md",
  "DEPLOYMENT.md",
];

const REQUIRED_PROD_SECRETS = [
  "DATABASE_URL",
  "SESSION_SECRET",
  "DATA_ENCRYPTION_KEY",
  "QR_HMAC_SECRET",
  "CRON_SECRET",
  "RAZORPAY_KEY_ID",
  "RAZORPAY_KEY_SECRET",
  "RAZORPAY_WEBHOOK_SECRET",
  "RESEND_API_KEY",
  "TURNSTILE_SECRET_KEY",
];

let failed = false;

console.log(`Startline Deployment Readiness Check (${root})\n`);

console.log("1. Repository & Cloudflare Workers Config Files:");
for (const rel of REQUIRED_FILES) {
  const exists = fs.existsSync(path.join(root, rel));
  console.log(`   [${exists ? "PASS" : "FAIL"}] ${rel}`);
  if (!exists) failed = true;
}

console.log("\n2. Production Secrets Checklist (set via `npx wrangler secret put <NAME>`):");
let missingSecrets = 0;
for (const key of REQUIRED_PROD_SECRETS) {
  const val = process.env[key];
  const configured = Boolean(val && !val.includes("replace-with"));
  if (!configured) missingSecrets += 1;
  console.log(`   [${configured ? "SET " : "TODO"}] ${key}`);
}

if (strictEnv && missingSecrets > 0) {
  console.error(`\nFAIL: ${missingSecrets} required production secret(s) are not set.`);
  failed = true;
}

if (failed) {
  process.exit(1);
}

console.log(
  `\nDeployment pre-flight PASSED (${REQUIRED_FILES.length}/${REQUIRED_FILES.length} config files verified; ${
    REQUIRED_PROD_SECRETS.length - missingSecrets
  }/${REQUIRED_PROD_SECRETS.length} secrets set in current shell).`
);
