import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export interface CertificatePdfInput {
  participantName: string;
  eventName: string;
  categoryName: string;
  bibNumber: string;
  finishTime: string;
  overallRank?: string;
  eventDateIst: string;
  city: string;
  verifyHash: string;
}

/**
 * Generates a crisp Swiss-editorial A4 landscape finisher certificate PDF
 * using pdf-lib (100% Cloudflare Workers compatible, zero headless browser required).
 */
export async function generateCertificatePdf(input: CertificatePdfInput): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([841.89, 595.28]); // A4 Landscape

  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const regular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const mono = await pdfDoc.embedFont(StandardFonts.CourierBold);

  const offWhite = rgb(0.973, 0.976, 0.98);
  const white = rgb(1, 1, 1);
  const obsidian = rgb(0.043, 0.051, 0.071);
  const slate = rgb(0.32, 0.37, 0.44);
  const cobalt = rgb(0.145, 0.388, 0.922);
  const hairline = rgb(0.898, 0.906, 0.922);

  // Architectural off-white frame + pure white inner sheet
  page.drawRectangle({ x: 0, y: 0, width: 841.89, height: 595.28, color: offWhite });
  page.drawRectangle({
    x: 36,
    y: 36,
    width: 769.89,
    height: 523.28,
    color: white,
    borderColor: hairline,
    borderWidth: 1.5,
  });

  // Top cobalt accent rule
  page.drawRectangle({ x: 36, y: 553.28, width: 769.89, height: 6, color: cobalt });

  // Header brand + city
  page.drawText("STARTLINE", { x: 76, y: 500, size: 16, font: bold, color: obsidian });
  page.drawText("/", { x: 175, y: 500, size: 16, font: bold, color: cobalt });
  page.drawText(input.city.toUpperCase(), { x: 188, y: 500, size: 13, font: mono, color: slate });

  page.drawText("OFFICIAL FINISHER CERTIFICATE", {
    x: 530,
    y: 502,
    size: 11,
    font: mono,
    color: cobalt,
  });

  // Main Awardee Copy
  page.drawText("Presented to", { x: 76, y: 428, size: 13, font: regular, color: slate });
  page.drawText(input.participantName, { x: 76, y: 378, size: 40, font: bold, color: obsidian });

  page.drawText(`For completing ${input.categoryName} at`, {
    x: 76,
    y: 332,
    size: 14,
    font: regular,
    color: slate,
  });
  page.drawText(input.eventName, { x: 76, y: 298, size: 22, font: bold, color: obsidian });

  // Horizontal divider
  page.drawLine({
    start: { x: 76, y: 262 },
    end: { x: 765, y: 262 },
    thickness: 1,
    color: hairline,
  });

  // Tabular Timing Metrics
  const metrics = [
    { label: "BIB NUMBER", value: input.bibNumber, x: 76 },
    { label: "NET FINISH TIME", value: input.finishTime, x: 245 },
    { label: "OVERALL RANK", value: input.overallRank ?? "FINISHER", x: 445 },
    { label: "EVENT DATE (IST)", value: input.eventDateIst, x: 615 },
  ];

  for (const m of metrics) {
    page.drawText(m.label, { x: m.x, y: 228, size: 10, font: mono, color: slate });
    page.drawText(m.value, { x: m.x, y: 202, size: 18, font: mono, color: obsidian });
  }

  // Verification Footer
  page.drawLine({
    start: { x: 76, y: 120 },
    end: { x: 765, y: 120 },
    thickness: 1,
    color: hairline,
  });

  page.drawText(`Verify authenticity: https://startline.in/cert/${input.verifyHash}`, {
    x: 76,
    y: 86,
    size: 10,
    font: mono,
    color: slate,
  });
  page.drawText("Timing & Results verified by Startline", {
    x: 545,
    y: 86,
    size: 10,
    font: regular,
    color: slate,
  });

  return pdfDoc.save({ useObjectStreams: true });
}
