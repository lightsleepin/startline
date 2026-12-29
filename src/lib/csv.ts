import { generateRegistrationCode } from "./crypto";

export interface ImportedParticipantRow {
  name: string;
  email: string;
  phone: string;
  categoryName: string;
  tshirtSize?: string;
  gender?: string;
  emergencyContact?: string;
}

export interface CsvImportResult {
  rows: ImportedParticipantRow[];
  errors: { line: number; reason: string }[];
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/**
 * Parses standard Startline CSVs AND legacy Townscript attendee export CSVs.
 * Supports aliases: "Attendee Name" / "Name", "Email Id" / "Email", "Ticket Name" / "Category", "Phone Number" / "Mobile".
 */
export function parseParticipantCsv(csvText: string): CsvImportResult {
  const lines = csvText
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { rows: [], errors: [{ line: 1, reason: "CSV must include a header row and at least one participant." }] };
  }

  const headers = parseCsvLine(lines[0]).map(normalizeHeader);
  const idx = (aliases: string[]) => headers.findIndex((h) => aliases.includes(h));

  const nameIdx = idx(["name", "attendeename", "participantname", "fullname"]);
  const emailIdx = idx(["email", "emailid", "attendeeemail", "participantemail"]);
  const phoneIdx = idx(["phone", "phonenumber", "mobile", "mobilenumber", "contact"]);
  const catIdx = idx(["category", "ticketname", "categoryname", "distance", "racecategory"]);
  const tshirtIdx = idx(["tshirtsize", "tshirt", "shirtsize", "size"]);
  const genderIdx = idx(["gender", "sex"]);
  const emergencyIdx = idx(["emergencycontact", "emergencyphone", "emergency"]);

  if (nameIdx === -1 || emailIdx === -1) {
    return {
      rows: [],
      errors: [
        {
          line: 1,
          reason: "Missing required columns: Name (or Attendee Name) and Email (or Email Id).",
        },
      ],
    };
  }

  const rows: ImportedParticipantRow[] = [];
  const errors: { line: number; reason: string }[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const name = cols[nameIdx] ?? "";
    const email = (cols[emailIdx] ?? "").toLowerCase();
    const phone = phoneIdx !== -1 ? cols[phoneIdx] ?? "" : "";
    const categoryName = catIdx !== -1 ? cols[catIdx] || "General" : "General";

    if (!name || !email.includes("@")) {
      errors.push({ line: i + 1, reason: `Invalid name or email ("${name}", "${email}").` });
      continue;
    }

    rows.push({
      name,
      email,
      phone,
      categoryName,
      tshirtSize: tshirtIdx !== -1 ? cols[tshirtIdx] || undefined : undefined,
      gender: genderIdx !== -1 ? cols[genderIdx] || undefined : undefined,
      emergencyContact: emergencyIdx !== -1 ? cols[emergencyIdx] || undefined : undefined,
    });
  }

  return { rows, errors };
}

/**
 * Neutralize spreadsheet formula injection (=, +, -, @, tab, CR) when CSVs are opened in Excel/Sheets.
 */
export function sanitizeCsvCell(value: string): string {
  const trimmed = value.trim();
  if (/^[=+\-@\t\r]/.test(trimmed)) {
    return `'${trimmed}`;
  }
  return trimmed;
}

/**
 * Generates N unique single-use sponsor/college voucher codes (e.g. "UPES-7HW4P2").
 */
export function generateVoucherBatch(params: {
  prefix: string;
  count: number;
}): string[] {
  const cleanPrefix = params.prefix
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 10) || "SL";
  const clampedCount = Math.min(500, Math.max(1, Math.floor(params.count)));
  const set = new Set<string>();
  while (set.size < clampedCount) {
    set.add(generateRegistrationCode(cleanPrefix));
  }
  return Array.from(set);
}
