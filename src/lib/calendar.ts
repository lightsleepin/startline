export interface CalendarEventInput {
  uid: string;
  title: string;
  description: string;
  location: string;
  startAt: Date;
  durationMinutes?: number;
}

function formatIcsUtc(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

/**
 * Generates an RFC 5545 .ics calendar file compatible with Google Calendar, Apple Calendar, and Outlook.
 */
export function buildIcsContent(input: CalendarEventInput): string {
  const endAt = new Date(
    input.startAt.getTime() + (input.durationMinutes ?? 120) * 60 * 1000
  );
  const now = new Date();

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Startline India//Events & Run Clubs//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${input.uid}@startline.in`,
    `DTSTAMP:${formatIcsUtc(now)}`,
    `DTSTART:${formatIcsUtc(input.startAt)}`,
    `DTEND:${formatIcsUtc(endAt)}`,
    `SUMMARY:${escapeIcsText(input.title)}`,
    `DESCRIPTION:${escapeIcsText(input.description)}`,
    `LOCATION:${escapeIcsText(input.location)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return `${lines.join("\r\n")}\r\n`;
}

/**
 * Extracts a Startline registration code from a scanned QR payload ("STARTLINE:SL-7HW4P2:...") or plain text.
 */
export function parseScannedQrCode(raw: string): string {
  const trimmed = raw.trim().toUpperCase();
  if (trimmed.startsWith("STARTLINE:")) {
    const parts = trimmed.split(":");
    return parts[1]?.trim() ?? trimmed;
  }
  return trimmed;
}
