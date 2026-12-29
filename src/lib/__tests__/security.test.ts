import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import {
  decryptAesGcm,
  encryptAesGcm,
  escapeHtml,
  sanitizeFilename,
} from "../crypto";
import { sanitizeCsvCell } from "../csv";
import { parseGpxXml } from "../gpx";
import { middleware } from "../../middleware";

describe("Security Audit Regression Tests", () => {
  it("encrypts and decrypts KYC PAN/bank JSON with AES-256-GCM and rejects tampered ciphertext", async () => {
    const secret = "super-secret-32-byte-startline-key";
    const payload = JSON.stringify({ pan: "ABCDE1234F", ifsc: "HDFC0001234" });

    const encrypted = await encryptAesGcm(payload, secret);
    expect(encrypted.startsWith("v1:")).toBe(true);
    expect(encrypted).not.toContain("ABCDE1234F");

    const decrypted = await decryptAesGcm(encrypted, secret);
    expect(decrypted).toBe(payload);

    // Wrong key fails authentication tag verification
    await expect(decryptAesGcm(encrypted, "wrong-secret")).rejects.toThrow();

    // Tampered ciphertext fails GCM tag verification
    const parts = encrypted.split(":");
    const tampered = `${parts[0]}:${parts[1]}:AAAA${parts[2].slice(4)}`;
    await expect(decryptAesGcm(tampered, secret)).rejects.toThrow();
  });

  it("escapes HTML injection payloads in email templates", () => {
    const malicious = '<script>alert("xss")</script><a href="https://evil.test">Click</a>';
    const safe = escapeHtml(malicious);
    expect(safe).not.toContain("<script>");
    expect(safe).not.toContain("<a ");
    expect(safe).toContain("&lt;script&gt;");
  });

  it("strips header-injection and path-traversal characters from Content-Disposition filenames", () => {
    expect(sanitizeFilename('../evil"\r\nX-Injected: true')).toBe("evilX-Injectedtrue");
    expect(sanitizeFilename("../../../etc/passwd")).toBe("etcpasswd");
    expect(sanitizeFilename("ORD-7HW4P2")).toBe("ORD-7HW4P2");
  });

  it("neutralizes Excel/DDE CSV formula injection cells", () => {
    expect(sanitizeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(sanitizeCsvCell("+SUM(A1:A5)")).toBe("'+SUM(A1:A5)");
    expect(sanitizeCsvCell("@IMPORTXML()")).toBe("'@IMPORTXML()");
    expect(sanitizeCsvCell("Aarav Negi")).toBe("Aarav Negi");
  });

  it("rejects oversized GPX payloads above 2 MB to prevent Workers CPU/memory DoS", () => {
    const huge = "<gpx>" + "a".repeat(2 * 1024 * 1024 + 10) + "</gpx>";
    expect(() => parseGpxXml(huge)).toThrow(/exceeds maximum allowed size/i);
  });

  it("blocks cross-origin mutating API requests with 403 (SA-16 CSRF protection)", () => {
    const req = new NextRequest("https://startline.in/api/runner/transfer", {
      method: "POST",
      headers: {
        host: "startline.in",
        origin: "https://evil.example",
        "content-type": "application/json",
        "content-length": "42",
      },
    });
    const res = middleware(req);
    expect(res.status).toBe(403);
  });

  it("blocks form-encoded mutating API requests with 415 (SA-16 Content-Type guard)", () => {
    const req = new NextRequest("https://startline.in/api/organizer/broadcast", {
      method: "POST",
      headers: {
        host: "startline.in",
        origin: "https://startline.in",
        "content-type": "application/x-www-form-urlencoded",
        "content-length": "64",
      },
    });
    const res = middleware(req);
    expect(res.status).toBe(415);
  });

  it("rejects mutating API payloads larger than 1 MB with 413 (SA-18 edge size guard)", () => {
    const req = new NextRequest("https://startline.in/api/checkout/hold", {
      method: "POST",
      headers: {
        host: "startline.in",
        origin: "https://startline.in",
        "content-type": "application/json",
        "content-length": String(1024 * 1024 + 1),
      },
    });
    const res = middleware(req);
    expect(res.status).toBe(413);
  });

  it("exempts signed webhooks and cron endpoints from CSRF Origin checks while allowing valid same-origin JSON", () => {
    const webhookReq = new NextRequest("https://startline.in/api/webhooks/razorpay", {
      method: "POST",
      headers: {
        host: "startline.in",
        origin: "https://api.razorpay.com",
        "content-type": "application/json",
        "content-length": "128",
      },
    });
    expect(middleware(webhookReq).status).toBe(200);

    const sameOriginReq = new NextRequest("https://startline.in/api/checkout/hold", {
      method: "POST",
      headers: {
        host: "startline.in",
        origin: "https://startline.in",
        "content-type": "application/json",
        "content-length": "128",
      },
    });
    expect(middleware(sameOriginReq).status).toBe(200);
  });
});
