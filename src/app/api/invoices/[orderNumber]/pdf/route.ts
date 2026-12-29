import { generateGstInvoicePdf } from "@/lib/invoice";

export async function GET(
  request: Request,
  context: { params: Promise<{ orderNumber: string }> }
) {
  const { orderNumber } = await context.params;
  const url = new URL(request.url);

  const subtotalPaise = Number(url.searchParams.get("subtotal") ?? "99900");
  const addonsPaise = Number(url.searchParams.get("addons") ?? "29900");
  const discountPaise = Number(url.searchParams.get("discount") ?? "0");
  const platformFeePaise = Number(url.searchParams.get("fee") ?? "2596");
  const gstPaise = Number(url.searchParams.get("gst") ?? "467");
  const totalPaise =
    Number(url.searchParams.get("total")) ||
    subtotalPaise + addonsPaise - discountPaise + platformFeePaise + gstPaise;

  const pdfBytes = await generateGstInvoicePdf({
    invoiceNumber: `INV-2027-${orderNumber.replace(/[^A-Z0-9]/gi, "").slice(-6)}`,
    orderNumber,
    issuedDateIst: "28 DEC 2026",
    buyerName: url.searchParams.get("name") ?? "Aarav Negi",
    buyerEmail: url.searchParams.get("email") ?? "aarav.negi@doon.in",
    eventName: url.searchParams.get("event") ?? "Dehradun Foothills Half Marathon",
    categoryName: url.searchParams.get("category") ?? "21.1K Half Marathon",
    organizerName: url.searchParams.get("organizer") ?? "Himalayan Striders",
    placeOfSupply: "Uttarakhand (05)",
    subtotalPaise,
    addonsPaise,
    discountPaise,
    platformFeePaise,
    gstPaise,
    totalPaise,
  });

  return new Response(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="startline-gst-invoice-${orderNumber}.pdf"`,
      "Cache-Control": "private, max-age=300",
    },
  });
}
