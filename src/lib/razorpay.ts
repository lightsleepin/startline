export interface CreateRazorpayOrderInput {
  amountPaise: number;
  receipt: string;
  notes?: Record<string, string>;
}

export interface RazorpayOrderResponse {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
  status: string;
}

function getRazorpayAuthHeader(): string | null {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret || keyId.includes("xxxxxxxxxxxxx")) {
    return null;
  }
  return `Basic ${btoa(`${keyId}:${keySecret}`)}`;
}

/**
 * Cloudflare Workers-native Razorpay REST order creation (zero Node-only SDK dependency).
 */
export async function createRazorpayOrder(
  input: CreateRazorpayOrderInput
): Promise<RazorpayOrderResponse> {
  const authHeader = getRazorpayAuthHeader();
  if (!authHeader) {
    return {
      id: `order_dev_${crypto.randomUUID().slice(0, 12)}`,
      amount: input.amountPaise,
      currency: "INR",
      receipt: input.receipt,
      status: "created",
    };
  }

  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: authHeader,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: input.amountPaise,
      currency: "INR",
      receipt: input.receipt,
      notes: input.notes ?? {},
    }),
  });

  if (!res.ok) {
    const err = await res.text().catch(() => "Unknown Razorpay error");
    throw new Error(`Razorpay order creation failed (${res.status}): ${err}`);
  }

  return (await res.json()) as RazorpayOrderResponse;
}

/**
 * Initiates an automatic refund (e.g., if payment captured after hold expiry on a sold-out event).
 */
export async function initiateRazorpayRefund(params: {
  paymentId: string;
  amountPaise: number;
  notes?: Record<string, string>;
}): Promise<{ id: string; status: string }> {
  const authHeader = getRazorpayAuthHeader();
  if (!authHeader) {
    return { id: `rfnd_dev_${crypto.randomUUID().slice(0, 10)}`, status: "processed" };
  }

  const res = await fetch(`https://api.razorpay.com/v1/payments/${params.paymentId}/refund`, {
    method: "POST",
    headers: {
      Authorization: authHeader,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: params.amountPaise,
      speed: "optimum",
      notes: params.notes ?? {},
    }),
  });

  if (!res.ok) {
    const err = await res.text().catch(() => "Unknown Razorpay refund error");
    throw new Error(`Razorpay refund failed (${res.status}): ${err}`);
  }

  return (await res.json()) as { id: string; status: string };
}
