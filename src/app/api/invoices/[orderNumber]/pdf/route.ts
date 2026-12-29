import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { events, getDb, orders, organizers } from "@/db";
import { getCurrentUser, isDbConfigured } from "@/lib/auth";
import { sanitizeFilename } from "@/lib/crypto";
import { generateGstInvoicePdf } from "@/lib/invoice";
import { formatIstEventDate } from "@/lib/time";

export async function GET(
  _request: Request,
  context: { params: Promise<{ orderNumber: string }> }
) {
  const { orderNumber } = await context.params;
  const safeOrderNum = sanitizeFilename(orderNumber);

  if (isDbConfigured() || process.env.NODE_ENV === "production") {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Sign in to download your GST invoice." }, { status: 401 });
    }

    const db = getDb();
    const rows = await db
      .select({
        order: orders,
        eventTitle: events.title,
        organizerName: organizers.name,
        ownerUserId: organizers.ownerUserId,
      })
      .from(orders)
      .innerJoin(events, eq(orders.eventId, events.id))
      .innerJoin(organizers, eq(events.organizerId, organizers.id))
      .where(eq(orders.orderNumber, orderNumber))
      .limit(1);

    if (rows.length === 0) {
      return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
    }

    const { order, eventTitle, organizerName, ownerUserId } = rows[0];
    const authorized =
      order.buyerUserId === user.id ||
      order.buyerEmail.toLowerCase() === user.email.toLowerCase() ||
      ownerUserId === user.id ||
      user.role === "admin";

    if (!authorized) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    const pdfBytes = await generateGstInvoicePdf({
      invoiceNumber: order.gstInvoiceNumber ?? `INV-${safeOrderNum}`,
      orderNumber: order.orderNumber,
      issuedDateIst: formatIstEventDate(order.paidAt ?? order.createdAt),
      buyerName: user.name,
      buyerEmail: order.buyerEmail,
      eventName: eventTitle,
      categoryName: "Event Registration",
      organizerName,
      placeOfSupply: "Uttarakhand (05)",
      subtotalPaise: order.subtotalPaise,
      addonsPaise: order.addonsPaise,
      discountPaise: order.discountPaise,
      platformFeePaise: order.platformFeePaise,
      gstPaise: order.gstPaise,
      totalPaise: order.totalPaise,
      razorpayPaymentId: order.razorpayPaymentId ?? undefined,
    });

    return new Response(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="startline-gst-invoice-${safeOrderNum}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  }

  // Local non-production preview fixture (ignores untrusted query params)
  const pdfBytes = await generateGstInvoicePdf({
    invoiceNumber: `INV-2027-${safeOrderNum.slice(-6)}`,
    orderNumber: safeOrderNum,
    issuedDateIst: "28 DEC 2026",
    buyerName: "Aarav Negi",
    buyerEmail: "aarav.negi@doon.in",
    eventName: "Dehradun Foothills Half Marathon",
    categoryName: "21.1K Half Marathon",
    organizerName: "Himalayan Striders",
    placeOfSupply: "Uttarakhand (05)",
    subtotalPaise: 99900,
    addonsPaise: 29900,
    discountPaise: 0,
    platformFeePaise: 2596,
    gstPaise: 467,
    totalPaise: 132863,
  });

  return new Response(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="startline-gst-invoice-${safeOrderNum}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
