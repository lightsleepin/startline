import { describe, it, expect } from "vitest";
import {
  decryptAesGcm,
  encryptAesGcm,
  escapeHtml,
  sanitizeFilename,
} from "../crypto";
import { sanitizeCsvCell } from "../csv";
import { parseGpxXml } from "../gpx";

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
});
