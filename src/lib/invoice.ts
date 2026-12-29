import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export interface GstInvoiceInput {
  invoiceNumber: string;
  orderNumber: string;
  issuedDateIst: string;
  buyerName: string;
  buyerEmail: string;
  eventName: string;
  categoryName: string;
  organizerName: string;
  placeOfSupply: string;
  subtotalPaise: number;
  addonsPaise: number;
  discountPaise: number;
  platformFeePaise: number;
  gstPaise: number;
  totalPaise: number;
  razorpayPaymentId?: string;
}

function fmtRs(paise: number): string {
  return `INR ${(paise / 100).toFixed(2)}`;
}

/**
 * Generates an Indian GST-compliant Tax Invoice & Booking Receipt PDF using pdf-lib
 * (100% Cloudflare Workers native). Splits 18% GST cleanly into CGST (9%) + SGST (9%).
 */
export async function generateGstInvoicePdf(input: GstInvoiceInput): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4 Portrait

  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const regular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const mono = await pdfDoc.embedFont(StandardFonts.CourierBold);

  const obsidian = rgb(0.043, 0.051, 0.071);
  const slate = rgb(0.32, 0.37, 0.44);
  const cobalt = rgb(0.145, 0.388, 0.922);
  const hairline = rgb(0.898, 0.906, 0.922);
  const subtleBg = rgb(0.973, 0.976, 0.98);

  // Top cobalt bar
  page.drawRectangle({ x: 0, y: 835.89, width: 595.28, height: 6, color: cobalt });

  // Brand header
  page.drawText("STARTLINE", { x: 48, y: 785, size: 18, font: bold, color: obsidian });
  page.drawText("/ DEHRADUN", { x: 156, y: 785, size: 12, font: mono, color: cobalt });
  page.drawText("TAX INVOICE & RECEIPT", { x: 385, y: 787, size: 11, font: mono, color: obsidian });

  page.drawLine({ start: { x: 48, y: 765 }, end: { x: 547, y: 765 }, thickness: 1, color: hairline });

  // Invoice metadata
  const metaLeft = [
    `Invoice No: ${input.invoiceNumber}`,
    `Order No: ${input.orderNumber}`,
    `Date (IST): ${input.issuedDateIst}`,
    `SAC Code: 998596 (Event Ticketing)`,
  ];
  metaLeft.forEach((line, i) => {
    page.drawText(line, { x: 48, y: 738 - i * 16, size: 9.5, font: mono, color: slate });
  });

  const metaRight = [
    `Billed To: ${input.buyerName}`,
    `Email: ${input.buyerEmail}`,
    `Place of Supply: ${input.placeOfSupply}`,
    `Payment Ref: ${input.razorpayPaymentId ?? "UPI / Razorpay Verified"}`,
  ];
  metaRight.forEach((line, i) => {
    page.drawText(line, { x: 310, y: 738 - i * 16, size: 9.5, font: regular, color: obsidian });
  });

  // Event summary box
  page.drawRectangle({
    x: 48,
    y: 610,
    width: 499,
    height: 54,
    color: subtleBg,
    borderColor: hairline,
    borderWidth: 1,
  });
  page.drawText(input.eventName, { x: 62, y: 642, size: 13, font: bold, color: obsidian });
  page.drawText(`${input.categoryName} · Organizer: ${input.organizerName}`, {
    x: 62,
    y: 623,
    size: 10,
    font: regular,
    color: slate,
  });

  // Line items table
  const cgstPaise = Math.floor(input.gstPaise / 2);
  const sgstPaise = input.gstPaise - cgstPaise;

  const rows: { label: string; amount: string; bold?: boolean }[] = [
    { label: `Event Registration — ${input.categoryName}`, amount: fmtRs(input.subtotalPaise) },
    ...(input.addonsPaise > 0
      ? [{ label: "Checkout Add-Ons (Kit / Shuttle / Merch)", amount: fmtRs(input.addonsPaise) }]
      : []),
    ...(input.discountPaise > 0
      ? [{ label: "Promo / Voucher Discount", amount: `-${fmtRs(input.discountPaise)}` }]
      : []),
    { label: "Startline Platform Convenience Fee", amount: fmtRs(input.platformFeePaise) },
    { label: "CGST @ 9% (on Platform Fee)", amount: fmtRs(cgstPaise) },
    { label: "SGST @ 9% (on Platform Fee)", amount: fmtRs(sgstPaise) },
    { label: "TOTAL PAID (INR)", amount: fmtRs(input.totalPaise), bold: true },
  ];

  let y = 572;
  page.drawText("DESCRIPTION", { x: 48, y, size: 9, font: mono, color: slate });
  page.drawText("AMOUNT", { x: 455, y, size: 9, font: mono, color: slate });
  y -= 10;
  page.drawLine({ start: { x: 48, y }, end: { x: 547, y }, thickness: 1, color: hairline });
  y -= 24;

  for (const row of rows) {
    if (row.bold) {
      page.drawLine({ start: { x: 48, y: y + 14 }, end: { x: 547, y: y + 14 }, thickness: 1, color: obsidian });
      y -= 6;
    }
    page.drawText(row.label, {
      x: 48,
      y,
      size: row.bold ? 11.5 : 10,
      font: row.bold ? bold : regular,
      color: obsidian,
    });
    page.drawText(row.amount, {
      x: 445,
      y,
      size: row.bold ? 11.5 : 10,
      font: mono,
      color: row.bold ? cobalt : obsidian,
    });
    y -= 24;
  }

  // Footer
  page.drawLine({ start: { x: 48, y: 92 }, end: { x: 547, y: 92 }, thickness: 1, color: hairline });
  page.drawText("This is a computer-generated GST tax invoice issued by Startline. No signature required.", {
    x: 48,
    y: 72,
    size: 8.5,
    font: regular,
    color: slate,
  });
  page.drawText("Zero platform cut on refunds · Support: support@startline.in", {
    x: 48,
    y: 56,
    size: 8.5,
    font: mono,
    color: slate,
  });

  return pdfDoc.save({ useObjectStreams: true });
}
