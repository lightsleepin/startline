const IST_TIMEZONE = "Asia/Kolkata";
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/**
 * Format a UTC Date into crisp IST display strings (e.g. "SUN, OCT 12 · 5:30 AM").
 */
export function formatIstEventDate(date: Date): string {
  const datePart = new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    weekday: "short",
    month: "short",
    day: "numeric",
  })
    .format(date)
    .toUpperCase();

  const timePart = new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(date)
    .toUpperCase();

  return `${datePart} · ${timePart}`;
}

/**
 * Returns YYYY-MM-DD in Asia/Kolkata regardless of server/edge timezone.
 */
export function toIstDateKey(date: Date): string {
  const shifted = new Date(date.getTime() + IST_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Computes Monday-based ISO week index in IST so weekly run-club streaks never drift at UTC midnight.
 */
export function getIstWeekIndex(date: Date): number {
  const shifted = new Date(date.getTime() + IST_OFFSET_MS);
  const dayStartUtc = Date.UTC(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth(),
    shifted.getUTCDate()
  );
  // Jan 1, 1970 was Thursday (day 4). Shift by 3 days so weeks start Monday.
  const daysSinceEpoch = Math.floor(dayStartUtc / 86_400_000);
  return Math.floor((daysSinceEpoch + 3) / 7);
}

/**
 * Updates weekly club attendance streak strictly in IST.
 * - Same week check-in: keeps streak unchanged (idempotent).
 * - Consecutive week check-in: increments streak by 1.
 * - Missed >= 1 week: resets streak to 1.
 */
export function computeNextWeeklyStreak(params: {
  lastAttendedAt: Date | null;
  currentStreak: number;
  longestStreak: number;
  attendedAt: Date;
}): { currentStreak: number; longestStreak: number } {
  if (!params.lastAttendedAt) {
    return {
      currentStreak: 1,
      longestStreak: Math.max(1, params.longestStreak),
    };
  }

  const prevWeek = getIstWeekIndex(params.lastAttendedAt);
  const nextWeek = getIstWeekIndex(params.attendedAt);
  const diff = nextWeek - prevWeek;

  if (diff <= 0) {
    return {
      currentStreak: Math.max(1, params.currentStreak),
      longestStreak: Math.max(1, params.longestStreak, params.currentStreak),
    };
  }

  const nextStreak = diff === 1 ? params.currentStreak + 1 : 1;
  return {
    currentStreak: nextStreak,
    longestStreak: Math.max(params.longestStreak, nextStreak),
  };
}
