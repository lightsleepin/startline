import { NextResponse, type NextRequest } from "next/server";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const CSRF_EXEMPT_PREFIXES = ["/api/webhooks/", "/api/cron/"];

/**
 * Edge CSRF & Request Integrity Middleware for Startline backend APIs:
 * 1. Enforces same-origin Origin header on all cookie-bearing mutating /api/* requests
 *    (exempting signed webhook and Cron endpoints which use HMAC/Bearer auth).
 * 2. Enforces JSON Content-Type on mutating /api/* endpoints to block HTML form CSRF.
 * 3. Rejects oversized request bodies (> 1 MB) early at the edge with 413.
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (!pathname.startsWith("/api/") || !MUTATING_METHODS.has(request.method)) {
    return NextResponse.next();
  }

  // Enforce 1 MB max body size at edge before parsing
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > 1024 * 1024) {
    return NextResponse.json(
      { error: "Request payload exceeds 1 MB limit." },
      { status: 413 }
    );
  }

  const isExempt = CSRF_EXEMPT_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  if (isExempt) {
    return NextResponse.next();
  }

  // Verify Origin header matches Host when present (blocks cross-site fetch/XHR CSRF)
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) {
        return NextResponse.json(
          { error: "Cross-origin state-changing request rejected." },
          { status: 403 }
        );
      }
    } catch {
      return NextResponse.json({ error: "Invalid Origin header." }, { status: 403 });
    }
  }

  // Require application/json on non-empty mutating API calls (blocks classic form-encoded CSRF)
  const contentType = request.headers.get("content-type") ?? "";
  if (contentLength > 0 && !contentType.toLowerCase().includes("application/json")) {
    return NextResponse.json(
      { error: "Content-Type must be application/json." },
      { status: 415 }
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*"],
};
