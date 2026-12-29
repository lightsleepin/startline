export interface PricingInput {
  unitPricePaise: number;
  earlyBirdPricePaise?: number | null;
  earlyBirdEndsAt?: Date | null;
  quantity: number;
  addonsTotalPaise?: number;
  coupon?: {
    discountType: "percent" | "flat_paise";
    value: number;
  } | null;
  /** Platform fee in basis points (e.g. 200 = 2.00%). Default 200 bps on paid orders. */
  platformFeeBps?: number;
  /** GST rate in basis points applied to platform fee (India default: 1800 = 18%). */
  gstBps?: number;
  now?: Date;
}

export interface PricingBreakdown {
  effectiveUnitPricePaise: number;
  isEarlyBirdActive: boolean;
  subtotalPaise: number;
  addonsPaise: number;
  discountPaise: number;
  taxableBasePaise: number;
  platformFeePaise: number;
  gstPaise: number;
  totalPaise: number;
}

/**
 * Pure integer-paise pricing calculator for Indian sports events and run clubs.
 * Zero floating-point drift; guarantees ₹0 platform fee and ₹0 GST on free/100%-discounted orders.
 */
export function calculateOrderPricing(input: PricingInput): PricingBreakdown {
  if (!Number.isInteger(input.quantity) || input.quantity < 1) {
    throw new Error("Quantity must be a positive integer.");
  }
  if (!Number.isInteger(input.unitPricePaise) || input.unitPricePaise < 0) {
    throw new Error("Unit price must be a non-negative integer in paise.");
  }

  const now = input.now ?? new Date();
  const isEarlyBirdActive =
    input.earlyBirdPricePaise != null &&
    input.earlyBirdEndsAt != null &&
    now.getTime() < input.earlyBirdEndsAt.getTime();

  const effectiveUnitPricePaise = isEarlyBirdActive
    ? input.earlyBirdPricePaise!
    : input.unitPricePaise;

  const subtotalPaise = effectiveUnitPricePaise * input.quantity;
  const addonsPaise = Math.max(0, Math.round(input.addonsTotalPaise ?? 0));
  const grossMerchandisePaise = subtotalPaise + addonsPaise;

  let discountPaise = 0;
  if (input.coupon && grossMerchandisePaise > 0) {
    if (input.coupon.discountType === "percent") {
      const clampedPct = Math.min(100, Math.max(0, input.coupon.value));
      discountPaise = Math.round((grossMerchandisePaise * clampedPct) / 100);
    } else {
      discountPaise = Math.min(grossMerchandisePaise, Math.max(0, input.coupon.value));
    }
  }

  const taxableBasePaise = Math.max(0, grossMerchandisePaise - discountPaise);

  if (taxableBasePaise === 0) {
    return {
      effectiveUnitPricePaise,
      isEarlyBirdActive,
      subtotalPaise,
      addonsPaise,
      discountPaise,
      taxableBasePaise: 0,
      platformFeePaise: 0,
      gstPaise: 0,
      totalPaise: 0,
    };
  }

  const platformFeeBps = input.platformFeeBps ?? 200; // 2%
  const gstBps = input.gstBps ?? 1800; // 18% GST on platform fee

  const platformFeePaise = Math.round((taxableBasePaise * platformFeeBps) / 10_000);
  const gstPaise = Math.round((platformFeePaise * gstBps) / 10_000);
  const totalPaise = taxableBasePaise + platformFeePaise + gstPaise;

  return {
    effectiveUnitPricePaise,
    isEarlyBirdActive,
    subtotalPaise,
    addonsPaise,
    discountPaise,
    taxableBasePaise,
    platformFeePaise,
    gstPaise,
    totalPaise,
  };
}

/**
 * Format integer paise into Indian Rupee display (e.g. 49900 -> "₹499", 125050 -> "₹1,250.50", 0 -> "Free").
 */
export function formatInr(paise: number, options?: { zeroLabel?: string }): string {
  if (paise === 0) {
    return options?.zeroLabel ?? "Free";
  }
  const rupees = paise / 100;
  const hasDecimals = paise % 100 !== 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(rupees);
}
