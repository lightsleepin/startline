import { NextResponse } from "next/server";
import { z } from "zod";
import { parseParticipantCsv } from "@/lib/csv";

const ImportCsvSchema = z.object({
  csvText: z.string().min(5).max(500_000),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = ImportCsvSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Provide valid CSV text to import." }, { status: 400 });
    }

    const result = parseParticipantCsv(parsed.data.csvText);
    if (result.rows.length === 0 && result.errors.length > 0) {
      return NextResponse.json(
        { error: result.errors[0].reason, errors: result.errors },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ok: true,
      importedCount: result.rows.length,
      errorCount: result.errors.length,
      preview: result.rows.slice(0, 20),
      errors: result.errors.slice(0, 20),
    });
  } catch (err) {
    console.error("CSV import error:", err);
    return NextResponse.json({ error: "Unable to parse participant CSV." }, { status: 500 });
  }
}
