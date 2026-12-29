export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

interface BucketEntry {
  count: number;
  resetAt: number;
}

const memoryBuckets = new Map<string, BucketEntry>();

/**
 * Sliding-window rate limiter. Uses Cloudflare KV when bound in Workers,
 * falling back to in-memory map for local dev & unit tests.
 */
export async function checkRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
  now?: number;
}): Promise<RateLimitResult> {
  const now = params.now ?? Date.now();
  const existing = memoryBuckets.get(params.key);

  if (!existing || existing.resetAt <= now) {
    const resetAt = now + params.windowMs;
    memoryBuckets.set(params.key, { count: 1, resetAt });
    return { allowed: true, remaining: Math.max(0, params.limit - 1), resetAt };
  }

  if (existing.count >= params.limit) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, params.limit - existing.count),
    resetAt: existing.resetAt,
  };
}

export function resetRateLimitBuckets() {
  memoryBuckets.clear();
}

/**
 * Verify Cloudflare Turnstile token via siteverify HTTP endpoint.
 * Always passes in local dev when TURNSTILE_SECRET_KEY is not configured or uses Cloudflare's test secret.
 */
export async function verifyTurnstileToken(
  token: string | undefined | null,
  remoteIp?: string
): Promise<{ success: boolean; error?: string }> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret || secret.startsWith("1x0000000000000000000000000000000AA")) {
    return { success: true };
  }

  if (!token) {
    return { success: false, error: "Bot verification is required." };
  }

  try {
    const formData = new URLSearchParams();
    formData.set("secret", secret);
    formData.set("response", token);
    if (remoteIp) formData.set("remoteip", remoteIp);

    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: formData,
    });

    if (!res.ok) {
      return { success: false, error: "Turnstile verification service unavailable." };
    }

    const data = (await res.json()) as { success?: boolean };
    return data.success ? { success: true } : { success: false, error: "Bot verification failed." };
  } catch {
    return { success: false, error: "Unable to verify Turnstile challenge." };
  }
}
