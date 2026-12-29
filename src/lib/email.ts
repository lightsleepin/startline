export interface SendEmailInput {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
}

/**
 * Workers-native Resend HTTP email sender.
 * In local dev without RESEND_API_KEY, logs safely without failing requests.
 */
export async function sendEmail(input: SendEmailInput): Promise<{ sent: boolean; id?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM ?? "Startline <passes@startline.in>";

  if (!apiKey || apiKey === "re_xxxxxxxxxxxxx") {
    if (process.env.NODE_ENV !== "test") {
      console.info(`[Startline Email Dev] To: ${Array.isArray(input.to) ? input.to.join(",") : input.to} | Subject: ${input.subject}`);
    }
    return { sent: true, id: "dev-local-email" };
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: Array.isArray(input.to) ? input.to : [input.to],
      subject: input.subject,
      html: input.html,
      text: input.text,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "Unknown Resend error");
    throw new Error(`Resend API error (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as { id?: string };
  return { sent: true, id: data.id };
}
