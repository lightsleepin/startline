const encoder = new TextEncoder();

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Constant-time string comparison safe on Cloudflare Workers Web Crypto runtime.
 */
export function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Compute HMAC-SHA256 hex digest using Web Crypto API (100% Cloudflare Workers compatible).
 */
export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return toHex(new Uint8Array(signature));
}

/**
 * Compute SHA-256 hex digest for OTP codes and session tokens.
 */
export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return toHex(new Uint8Array(digest));
}

/**
 * Sign a QR race pass payload so offline BIB Expo PWAs can verify authenticity without network.
 */
export async function signQrPass(
  secret: string,
  payload: { registrationCode: string; eventId: string; categoryId: string }
): Promise<string> {
  const canonical = `${payload.registrationCode}:${payload.eventId}:${payload.categoryId}`;
  return hmacSha256Hex(secret, canonical);
}

export async function verifyQrPass(
  secret: string,
  payload: { registrationCode: string; eventId: string; categoryId: string },
  providedHmac: string
): Promise<boolean> {
  const expected = await signQrPass(secret, payload);
  return timingSafeEqualStr(expected, providedHmac);
}

/**
 * Verify Razorpay webhook X-Razorpay-Signature header using Web Crypto HMAC-SHA256.
 */
export async function verifyRazorpayWebhookSignature(
  rawBody: string,
  signatureHeader: string,
  webhookSecret: string
): Promise<boolean> {
  if (!signatureHeader || !webhookSecret) return false;
  const expected = await hmacSha256Hex(webhookSecret, rawBody);
  return timingSafeEqualStr(expected, signatureHeader);
}

/**
 * Generate unambiguous human-readable registration code (e.g. "SL-7HW4P2").
 */
const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export function generateRegistrationCode(prefix = "SL"): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let suffix = "";
  for (let i = 0; i < bytes.length; i++) {
    suffix += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `${prefix}-${suffix}`;
}

/**
 * Mask email for unauthenticated "Lost your ticket?" lookups to prevent PII scraping.
 */
export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "***";
  if (local.length <= 2) return `${local[0] ?? "*"}***@${domain}`;
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

async function deriveAesKey(secret: string): Promise<CryptoKey> {
  const keyMaterial = await crypto.subtle.digest("SHA-256", encoder.encode(secret));
  return crypto.subtle.importKey("raw", keyMaterial, { name: "AES-GCM" }, false, [
    "encrypt",
    "decrypt",
  ]);
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/**
 * Encrypt sensitive data (e.g. organizer PAN & bank details) at rest using Web Crypto AES-256-GCM.
 */
export async function encryptAesGcm(plaintext: string, secret: string): Promise<string> {
  const key = await deriveAesKey(secret);
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoder.encode(plaintext)
  );
  return `v1:${bytesToBase64(iv)}:${bytesToBase64(new Uint8Array(ciphertext))}`;
}

export async function decryptAesGcm(encoded: string, secret: string): Promise<string> {
  const parts = encoded.split(":");
  if (parts.length !== 3 || parts[0] !== "v1") {
    throw new Error("Unsupported ciphertext format.");
  }
  const key = await deriveAesKey(secret);
  const iv = base64ToBytes(parts[1]);
  const ciphertext = base64ToBytes(parts[2]);
  const plainBuf = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: iv as BufferSource },
    key,
    ciphertext as BufferSource
  );
  return new TextDecoder().decode(plainBuf);
}

/**
 * Escape HTML special characters before interpolating user-controlled text into email templates.
 */
export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Strip path traversal, quotes, and header-injection characters from Content-Disposition filenames.
 */
export function sanitizeFilename(raw: string): string {
  return raw.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64) || "document";
}
