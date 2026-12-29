import { generateCertificatePdf } from "@/lib/certificate";

export async function GET(
  request: Request,
  context: { params: Promise<{ hash: string }> }
) {
  const { hash } = await context.params;
  const url = new URL(request.url);

  const pdfBytes = await generateCertificatePdf({
    participantName: url.searchParams.get("name") ?? "Aarav Negi",
    eventName: url.searchParams.get("event") ?? "Dehradun Foothills Half Marathon",
    categoryName: url.searchParams.get("category") ?? "21.1K Half Marathon",
    bibNumber: url.searchParams.get("bib") ?? "21-1042",
    finishTime: url.searchParams.get("time") ?? "01:44:28",
    overallRank: url.searchParams.get("rank") ?? "#18 OVERALL",
    eventDateIst: url.searchParams.get("date") ?? "24 JAN 2027",
    city: "Dehradun",
    verifyHash: hash,
  });

  return new Response(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="startline-certificate-${hash}.pdf"`,
      "Cache-Control": "public, max-age=3600",
    },
  });
}
