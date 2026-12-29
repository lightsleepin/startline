"use client";

import { use, useMemo, useReducer, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, QrCode, Share2, ShieldCheck } from "lucide-react";
import { getEventBySlug } from "@/lib/catalog";
import { calculateOrderPricing, formatInr } from "@/lib/pricing";
import { cn } from "@/lib/cn";
import {
  checkoutFlowReducer,
  checkoutStepNumber,
  initialCheckoutFlowState,
} from "@/lib/state-machines";

export default function EventRegisterPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(props.params);
  const event = getEventBySlug(slug);

  const [flow, dispatch] = useReducer(checkoutFlowReducer, initialCheckoutFlowState);
  const [selectedCatId, setSelectedCatId] = useState(event?.categories[0]?.id ?? "");
  const [quantity, setQuantity] = useState(1);
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [couponCode, setCouponCode] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [participantName, setParticipantName] = useState("");
  const [tshirtSize, setTshirtSize] = useState("M");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [waiverAccepted, setWaiverAccepted] = useState(false);

  const step = checkoutStepNumber(flow);
  const submitting = flow.phase === "submitting_hold";
  const activeError =
    flow.phase === "selecting_category" || flow.phase === "entering_details" ? flow.error : null;

  const selectedCategory = event?.categories.find((c) => c.id === selectedCatId) ?? event?.categories[0];

  const addonsTotalPaise = useMemo(() => {
    if (!event) return 0;
    return event.addons
      .filter((a) => selectedAddonIds.includes(a.id))
      .reduce((sum, a) => sum + a.pricePaise, 0);
  }, [event, selectedAddonIds]);

  const pricing = useMemo(() => {
    if (!selectedCategory) return null;
    const demoCoupon =
      couponCode.trim().toUpperCase() === "DOON10"
        ? { discountType: "percent" as const, value: 10 }
        : couponCode.trim().toUpperCase() === "UPES100"
          ? { discountType: "percent" as const, value: 100 }
          : null;

    return calculateOrderPricing({
      unitPricePaise: selectedCategory.pricePaise,
      earlyBirdPricePaise: selectedCategory.earlyBirdPricePaise,
      earlyBirdEndsAt: selectedCategory.earlyBirdEndsAt
        ? new Date(selectedCategory.earlyBirdEndsAt)
        : null,
      quantity,
      addonsTotalPaise,
      coupon: demoCoupon,
    });
  }, [selectedCategory, quantity, addonsTotalPaise, couponCode]);

  if (!event || !selectedCategory || !pricing) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-ink">Event not found</h1>
        <Link href="/events" className="mt-4 inline-block text-sm font-medium text-accent">
          Back to Dehradun events
        </Link>
      </div>
    );
  }

  function toggleAddon(id: string) {
    setSelectedAddonIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleConfirmOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!event || !selectedCategory || flow.phase !== "entering_details") return;
    dispatch({ type: "SUBMIT_HOLD" });
    try {
      const res = await fetch("/api/checkout/hold", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventSlug: event.slug,
          categoryId: selectedCategory.id,
          quantity,
          addonIds: selectedAddonIds,
          couponCode: couponCode.trim() || undefined,
          buyerEmail,
          buyerPhone,
          participants: [
            {
              name: participantName,
              tshirtSize,
              emergencyContact,
            },
          ],
          waiverAccepted: true,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        orderNumber?: string;
        registrationCode?: string;
        mode?: string;
        pricing?: { totalPaise: number };
      };
      if (!res.ok) {
        dispatch({ type: "HOLD_FAILED", error: data.error ?? "Checkout failed." });
        return;
      }
      dispatch({
        type: "HOLD_CONFIRMED",
        confirmation: {
          orderNumber: data.orderNumber ?? "ORD-CONFIRMED",
          registrationCode: data.registrationCode ?? "SL-PASS01",
          mode: data.mode ?? "instant_free_rsvp",
          totalPaise: data.pricing?.totalPaise ?? 0,
        },
      });
    } catch {
      dispatch({
        type: "HOLD_FAILED",
        error: "Network error while locking your slot. Please try again.",
      });
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <Link
        href={`/events/${event.slug}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
        <span>Back to {event.title}</span>
      </Link>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-extrabold tracking-[-0.025em] text-ink">
          Register for {event.title}
        </h1>
        <span
          data-machine-phase={flow.phase}
          className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface px-3 py-1 font-data text-[11px] font-semibold uppercase tracking-wide text-ink-muted"
        >
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              flow.phase === "confirmed"
                ? "bg-[var(--status-open)]"
                : submitting
                  ? "animate-pulse bg-accent"
                  : "bg-accent"
            )}
          />
          {flow.phase.replace("_", " ")}
        </span>
      </div>

      {/* 3-Step Indicator */}
      <ol className="mt-6 grid grid-cols-3 gap-3 font-data text-xs">
        {[
          { n: 1, label: "1. CATEGORY & ADD-ONS" },
          { n: 2, label: "2. RUNNER DETAILS" },
          { n: 3, label: "3. PASS & SHARE CARD" },
        ].map((item) => (
          <li
            key={item.n}
            className={cn(
              "rounded-lg border px-3 py-2 text-center font-medium",
              step === item.n
                ? "border-accent bg-accent-tint text-accent"
                : step > item.n
                  ? "border-[var(--status-open)]/30 bg-surface text-[var(--status-open)]"
                  : "border-hairline bg-surface text-ink-muted"
            )}
          >
            {item.label}
          </li>
        ))}
      </ol>

      {activeError && (
        <div
          role="alert"
          className="mt-5 rounded-lg border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/10 px-4 py-3 text-sm text-[var(--status-danger)]"
        >
          {activeError}
        </div>
      )}

      {flow.phase === "selecting_category" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 rounded-2xl border border-hairline bg-surface p-6 lg:col-span-7">
            <div>
              <h2 className="font-display text-lg font-bold text-ink">Select Category</h2>
              <div className="mt-3 space-y-2.5">
                {event.categories.map((cat) => (
                  <label
                    key={cat.id}
                    className={cn(
                      "flex cursor-pointer items-center justify-between rounded-xl border p-4 transition-colors",
                      selectedCatId === cat.id
                        ? "border-accent bg-accent-tint/50"
                        : "border-hairline bg-canvas hover:bg-subtle"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="category"
                        checked={selectedCatId === cat.id}
                        onChange={() => setSelectedCatId(cat.id)}
                        className="accent-[var(--accent)]"
                      />
                      <div>
                        <p className="text-sm font-semibold text-ink">{cat.name}</p>
                        <p className="font-data text-xs text-ink-muted">
                          {cat.capacity - cat.confirmedCount} spots left
                        </p>
                      </div>
                    </div>
                    <span className="font-data text-sm font-bold text-ink">
                      {formatInr(cat.earlyBirdPricePaise ?? cat.pricePaise)}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-ink">
                Number of Participants (1–10)
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={quantity}
                onChange={(e) => setQuantity(Math.min(10, Math.max(1, Number(e.target.value) || 1)))}
                className="mt-1.5 w-28 rounded-lg border border-hairline bg-canvas px-3 py-2 font-data text-sm text-ink focus:border-accent focus:outline-none"
              />
            </div>

            {event.addons.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-ink">Optional Add-Ons</h3>
                <div className="mt-2.5 space-y-2">
                  {event.addons.map((addon) => (
                    <label
                      key={addon.id}
                      className="flex cursor-pointer items-center justify-between rounded-xl border border-hairline bg-canvas p-3.5"
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={selectedAddonIds.includes(addon.id)}
                          onChange={() => toggleAddon(addon.id)}
                        />
                        <span className="text-sm text-ink">{addon.name}</span>
                      </div>
                      <span className="font-data text-sm font-semibold text-ink">
                        +{formatInr(addon.pricePaise)}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-ink">
                Promo / College Voucher Code{" "}
                <span className="text-ink-muted">(Try DOON10 or UPES100)</span>
              </label>
              <input
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                placeholder="Enter code"
                className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 font-data text-sm uppercase text-ink focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <aside className="rounded-2xl border border-hairline bg-surface p-6 lg:col-span-5">
            <h2 className="font-display text-lg font-bold text-ink">Fee Breakdown</h2>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-muted">
                  Tickets ({quantity}×)
                </dt>
                <dd className="font-data text-ink">{formatInr(pricing.subtotalPaise)}</dd>
              </div>
              {pricing.addonsPaise > 0 && (
                <div className="flex justify-between">
                  <dt className="text-ink-muted">Add-Ons</dt>
                  <dd className="font-data text-ink">{formatInr(pricing.addonsPaise)}</dd>
                </div>
              )}
              {pricing.discountPaise > 0 && (
                <div className="flex justify-between text-[var(--status-open)]">
                  <dt>Discount</dt>
                  <dd className="font-data">-{formatInr(pricing.discountPaise)}</dd>
                </div>
              )}
              {pricing.platformFeePaise > 0 && (
                <div className="flex justify-between">
                  <dt className="text-ink-muted">Platform Fee (2%)</dt>
                  <dd className="font-data text-ink">{formatInr(pricing.platformFeePaise)}</dd>
                </div>
              )}
              {pricing.gstPaise > 0 && (
                <div className="flex justify-between">
                  <dt className="text-ink-muted">GST (18% on fee)</dt>
                  <dd className="font-data text-ink">{formatInr(pricing.gstPaise)}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-hairline pt-3 text-base font-bold text-ink">
                <dt>Total Payable</dt>
                <dd className="font-data">{formatInr(pricing.totalPaise)}</dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={() => dispatch({ type: "PROCEED_TO_DETAILS" })}
              className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent px-5 text-sm font-semibold text-white hover:bg-accent-hover"
            >
              <span>Continue to Runner Info</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </aside>
        </div>
      )}

      {(flow.phase === "entering_details" || flow.phase === "submitting_hold") && (
        <form
          onSubmit={handleConfirmOrder}
          className="mt-6 space-y-5 rounded-2xl border border-hairline bg-surface p-6 sm:p-8"
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-ink">Participant Full Name</label>
              <input
                required
                value={participantName}
                onChange={(e) => setParticipantName(e.target.value)}
                placeholder="Aarav Negi"
                className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-ink">Email (for QR Pass &amp; GST Invoice)</label>
              <input
                type="email"
                required
                value={buyerEmail}
                onChange={(e) => setBuyerEmail(e.target.value)}
                placeholder="aarav@doon.in"
                className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-ink">Mobile Number</label>
              <input
                required
                value={buyerPhone}
                onChange={(e) => setBuyerPhone(e.target.value)}
                placeholder="9876543210"
                className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 font-data text-sm text-ink focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-ink">T-Shirt Size</label>
              <select
                value={tshirtSize}
                onChange={(e) => setTshirtSize(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
              >
                {["XS", "S", "M", "L", "XL", "XXL"].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-ink">Emergency Contact Name &amp; Phone</label>
            <input
              required
              value={emergencyContact}
              onChange={(e) => setEmergencyContact(e.target.value)}
              placeholder="Rohan Negi — 9876500000"
              className="mt-1.5 w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <label className="flex items-start gap-3 rounded-xl border border-hairline bg-canvas p-4 text-xs leading-relaxed text-ink-muted">
            <input
              type="checkbox"
              required
              checked={waiverAccepted}
              onChange={(e) => setWaiverAccepted(e.target.checked)}
              className="mt-0.5"
            />
            <span>{event.waiverText}</span>
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => dispatch({ type: "BACK_TO_CATEGORY" })}
              className="inline-flex h-10 items-center rounded-lg border border-hairline px-4 text-sm font-medium text-ink hover:bg-subtle disabled:opacity-60"
            >
              Back
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-accent px-6 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
              <span>
                {submitting
                  ? "Locking slot atomically..."
                  : pricing.totalPaise === 0
                    ? "Confirm Free RSVP"
                    : `Reserve & Pay ${formatInr(pricing.totalPaise)}`}
              </span>
            </button>
          </div>
        </form>
      )}

      {flow.phase === "confirmed" && (
        <div className="mt-6 space-y-6 rounded-2xl border border-hairline bg-surface p-6 sm:p-8">
          <div className="flex items-center gap-3 text-[var(--status-open)]">
            <CheckCircle2 className="h-6 w-6" strokeWidth={1.75} />
            <h2 className="font-display text-2xl font-bold text-ink">You&apos;re on the Startline!</h2>
          </div>

          <div className="grid gap-4 rounded-xl border border-hairline bg-canvas p-5 font-data text-sm sm:grid-cols-3">
            <div>
              <p className="text-xs text-ink-muted">REGISTRATION CODE</p>
              <p className="mt-1 font-bold text-ink">{flow.confirmation.registrationCode}</p>
            </div>
            <div>
              <p className="text-xs text-ink-muted">ORDER NUMBER</p>
              <p className="mt-1 font-bold text-ink">{flow.confirmation.orderNumber}</p>
            </div>
            <div>
              <p className="text-xs text-ink-muted">TOTAL</p>
              <p className="mt-1 font-bold text-ink">{formatInr(flow.confirmation.totalPaise)}</p>
            </div>
          </div>

          {/* Post-Checkout Viral Share Card */}
          <div className="overflow-hidden rounded-xl border border-hairline bg-canvas">
            <img
              src={`/api/og/event/${event.slug}?runner=${encodeURIComponent(participantName)}`}
              alt="Your personalized Startline share card"
              className="w-full border-b border-hairline"
            />
            <div className="flex flex-wrap items-center justify-between gap-3 p-4">
              <span className="text-sm font-medium text-ink">
                Share your registration card with friends in Dehradun
              </span>
              <div className="flex items-center gap-2.5">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(
                    `I'm lined up for ${event.title} on Startline! Join me in Dehradun.`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-4 text-xs font-semibold text-white hover:bg-accent-hover"
                >
                  <Share2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Share on WhatsApp</span>
                </a>
                <a
                  href={`/api/invoices/${flow.confirmation.orderNumber}/pdf?name=${encodeURIComponent(
                    participantName
                  )}&email=${encodeURIComponent(buyerEmail)}&event=${encodeURIComponent(
                    event.title
                  )}&category=${encodeURIComponent(selectedCategory.name)}&total=${flow.confirmation.totalPaise}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-9 items-center rounded-lg border border-hairline bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-subtle"
                >
                  GST Invoice (PDF)
                </a>
                <Link
                  href={`/verify?code=${flow.confirmation.registrationCode}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-hairline bg-surface px-4 text-xs font-semibold text-ink hover:bg-subtle"
                >
                  <QrCode className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Open QR Race Pass</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
