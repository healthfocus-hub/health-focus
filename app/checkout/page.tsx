"use client";

import { useEffect, useMemo, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type CartItem = {
  id: string;
  name: string;
  price: number;
  currency: string;
  image_path: string | null;
  quantity: number;
};

type PaymentOptions = {
  bankTransfer: {
    enabled: true;
    bankName: string;
    accountName: string;
    accountNumber: string;
    currency: string;
  } | null;
  mtn: {
    enabled: true;
    number: string;
    accountName: string;
  } | null;
  cashOnDelivery: boolean;
};

type PaymentMethod =
  | "bank_transfer"
  | "mtn_mobile_money"
  | "cash_on_delivery";

type DeliveryPricing = {
  juba_fee_usd: number;
  outside_juba_fee_usd: number;
  free_delivery_threshold_usd: number;
  exchange_rate_usd_to_ssp: number;
};

function formatMoney(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export default function CheckoutPage() {
  const router = useRouter();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartLoading, setCartLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [paymentOptions, setPaymentOptions] =
    useState<PaymentOptions | null>(null);
  const [paymentLoading, setPaymentLoading] = useState(true);
  const [paymentError, setPaymentError] = useState("");

  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod | "">("");
  const [paymentReference, setPaymentReference] = useState("");

  const [deliveryPricing, setDeliveryPricing] =
    useState<DeliveryPricing | null>(null);
  const [deliveryPricingLoading, setDeliveryPricingLoading] = useState(true);
  const [deliveryPricingError, setDeliveryPricingError] = useState("");
  const [deliveryArea, setDeliveryArea] = useState<"juba" | "outside_juba">("juba");
  const [deliveryLocation, setDeliveryLocation] = useState("");

  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    address: "",
    notes: "",
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem("health-focus-cart");
      const parsed = saved ? JSON.parse(saved) : [];
      setCart(Array.isArray(parsed) ? parsed : []);
    } catch {
      setCart([]);
    } finally {
      setCartLoading(false);
    }
  }, []);

  useEffect(() => {
    async function loadDeliveryPricing() {
      setDeliveryPricingLoading(true);
      setDeliveryPricingError("");

      try {
        const response = await fetch("/api/delivery-pricing", {
          cache: "no-store",
        });
        const result = await response.json();

        if (!response.ok || !result.settings) {
          throw new Error(result.error || "Unable to load delivery pricing.");
        }

        setDeliveryPricing(result.settings as DeliveryPricing);
      } catch (error) {
        console.error("Delivery pricing loading failed:", error);
        setDeliveryPricingError(
          error instanceof Error
            ? error.message
            : "Unable to load delivery pricing."
        );
      } finally {
        setDeliveryPricingLoading(false);
      }
    }

    loadDeliveryPricing();
  }, []);

  useEffect(() => {
    async function loadPaymentOptions() {
      setPaymentLoading(true);
      setPaymentError("");

      try {
        const response = await fetch("/api/payment-options", {
          cache: "no-store",
        });

        const result = await response.json();

        if (!response.ok || !result.options) {
          throw new Error(
            result.error || "Unable to load payment methods."
          );
        }

        const options = result.options as PaymentOptions;
        setPaymentOptions(options);

        if (options.bankTransfer?.enabled) {
          setPaymentMethod("bank_transfer");
        } else if (options.mtn?.enabled) {
          setPaymentMethod("mtn_mobile_money");
        } else if (options.cashOnDelivery) {
          setPaymentMethod("cash_on_delivery");
        } else {
          setPaymentMethod("");
        }
      } catch (error) {
        console.error("Payment options loading failed:", error);
        setPaymentError(
          error instanceof Error
            ? error.message
            : "Unable to load payment methods."
        );
      } finally {
        setPaymentLoading(false);
      }
    }

    loadPaymentOptions();
  }, []);

  const totals = useMemo(() => {
    const result: Record<string, number> = {};

    cart.forEach((item) => {
      const currency = item.currency || "USD";
      result[currency] =
        (result[currency] || 0) + item.price * item.quantity;
    });

    return result;
  }, [cart]);

  const currencies = Object.keys(totals);
  const mixedCurrencies = currencies.length > 1;

  const totalItems = cart.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  const currency = currencies[0] || "USD";
  const subtotal = totals[currency] || 0;
  const supportedCurrency = currency === "USD" || currency === "SSP";
  const exchangeRate = Number(deliveryPricing?.exchange_rate_usd_to_ssp || 0);
  const validExchangeRate = Number.isFinite(exchangeRate) && exchangeRate > 0;
  const threshold = currency === "SSP"
    ? (deliveryPricing?.free_delivery_threshold_usd || 150) * exchangeRate
    : (deliveryPricing?.free_delivery_threshold_usd || 150);

  const deliveryFee = !deliveryPricing || !supportedCurrency ||
    (currency === "SSP" && !validExchangeRate) ||
    subtotal >= threshold
      ? 0
      : Math.round(
          (
            deliveryArea === "juba"
              ? deliveryPricing.juba_fee_usd
              : deliveryPricing.outside_juba_fee_usd
          ) * (currency === "SSP" ? exchangeRate : 1) * 100
        ) / 100;

  const orderTotal = Math.round((subtotal + deliveryFee) * 100) / 100;
  const deliveryReady =
    !deliveryPricingLoading &&
    !deliveryPricingError &&
    !!deliveryPricing &&
    supportedCurrency &&
    (currency !== "SSP" || validExchangeRate) &&
    (deliveryArea !== "outside_juba" || !!deliveryLocation.trim());

  function handleChange(
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (isSubmitting || cart.length === 0 || mixedCurrencies) return;

    if (!deliveryReady) {
      alert(
        deliveryPricingError ||
        (currency === "SSP" && !validExchangeRate
          ? "SSP checkout is temporarily unavailable. Please contact Health Focus."
          : "Please complete your delivery details and try again.")
      );
      return;
    }

    if (paymentLoading || !paymentOptions) {
      alert("Payment methods are not available yet. Please try again.");
      return;
    }

    if (!paymentMethod) {
      alert("Please select a payment method.");
      return;
    }

    if (
      paymentMethod !== "cash_on_delivery" &&
      !paymentReference.trim()
    ) {
      alert("Please enter your payment transaction reference.");
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...form,
          deliveryArea,
          deliveryLocation:
            deliveryArea === "outside_juba" ? deliveryLocation.trim() : null,
          paymentMethod,
          paymentReference:
            paymentMethod === "cash_on_delivery"
              ? null
              : paymentReference.trim(),
          items: cart.map((item) => ({
            id: item.id,
            quantity: item.quantity,
          })),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        alert(result.error || "Checkout failed. Please try again.");
        return;
      }

      localStorage.removeItem("health-focus-cart");

      router.push(
        `/order-confirmation?order=${encodeURIComponent(result.orderNumber)}`
      );
    } catch {
      alert("Unable to submit your order. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const availableMethods = [
    {
      id: "bank_transfer" as const,
      title: "Ecobank Bank Transfer",
      description: "Pay directly into our bank account.",
      icon: "🏦",
      enabled: !!paymentOptions?.bankTransfer?.enabled,
    },
    {
      id: "mtn_mobile_money" as const,
      title: "MTN Mobile Money",
      description: "Pay using your MTN Mobile Money account.",
      icon: "📱",
      enabled: !!paymentOptions?.mtn?.enabled,
    },
    {
      id: "cash_on_delivery" as const,
      title: "Cash on Delivery",
      description: "Pay when your order is delivered.",
      icon: "💵",
      enabled: !!paymentOptions?.cashOnDelivery,
    },
  ].filter((method) => method.enabled);

  const inputClass =
    "w-full rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#25BDB8] focus:ring-2 focus:ring-[#25F4EE]/25";

  const labelClass =
    "mb-1.5 block text-xs font-semibold text-[#222222]";

  return (
    <main className="min-h-screen bg-[#F7F4EC] px-3 py-5 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-5xl">
        <Link
          href="/cart"
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#168E8A] transition hover:text-[#111111]"
        >
          ← Back to Cart
        </Link>

        <div className="mt-4 border-b border-[#25BDB8]/20 pb-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#159F9A]">
            HEALTH FOCUS
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#111111] sm:text-3xl">
            Checkout
          </h1>
          <p className="mt-1 text-xs text-gray-500 sm:text-sm">
            Enter your delivery details and choose your payment method.
          </p>
        </div>

        {cartLoading ? (
          <div className="mt-6 rounded-2xl border border-[#25BDB8]/15 bg-white px-5 py-10 text-center">
            <div className="mx-auto h-7 w-7 animate-spin rounded-full border-4 border-[#25BDB8]/20 border-t-[#25BDB8]" />
            <p className="mt-3 text-xs font-medium text-gray-500">
              Preparing your checkout...
            </p>
          </div>
        ) : cart.length === 0 ? (
          <div className="mx-auto mt-6 w-full max-w-xl rounded-2xl border border-[#25BDB8]/15 bg-white px-5 py-10 text-center">
            <div className="text-3xl">🛍️</div>
            <h2 className="mt-3 text-lg font-semibold text-[#111111]">
              Your cart is empty
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              Add products before proceeding to checkout.
            </p>
            <Link
              href="/"
              className="mt-5 inline-flex rounded-full bg-[#25BDB8] px-6 py-2.5 text-xs font-bold text-[#111111] transition hover:bg-[#25F4EE]"
            >
              Explore Products
            </Link>
          </div>
        ) : (
          <div className="mt-5 grid items-start gap-4 min-[900px]:grid-cols-[0.85fr_1.15fr] min-[900px]:gap-5">
            {/* Order Summary */}
            <section className="rounded-2xl border border-[#25BDB8]/20 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-[#111111]">
                    Order Summary
                  </h2>
                  <p className="mt-0.5 text-xs text-gray-500">
                    {totalItems} {totalItems === 1 ? "item" : "items"} in your order
                  </p>
                </div>
                <span className="rounded-full bg-[#E9FBFA] px-2.5 py-1 text-[10px] font-bold text-[#168E8A]">
                  {totalItems} ITEMS
                </span>
              </div>

              <div className="mt-4 divide-y divide-gray-100">
                {cart.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#F7F4EC] sm:h-16 sm:w-16">
                      {item.image_path ? (
                        <img
                          src={item.image_path}
                          alt={item.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xl">
                          🌿
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-xs font-semibold text-[#111111] sm:text-sm">
                        {item.name}
                      </p>
                      <p className="mt-1 text-[11px] text-gray-500">
                        Qty: {item.quantity}
                      </p>
                    </div>

                    <p className="shrink-0 text-xs font-bold text-[#111111] sm:text-sm">
                      {formatMoney(
                        item.price * item.quantity,
                        item.currency
                      )}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-4 border-t border-gray-100 pt-3">
                <div className="flex justify-between text-xs text-gray-500">
                  <span>Total items</span>
                  <span className="font-semibold text-[#111111]">
                    {totalItems}
                  </span>
                </div>

                {currencies.map((itemCurrency) => (
                  <div key={itemCurrency} className="mt-3 space-y-2">
                    <div className="flex justify-between text-xs text-gray-600">
                      <span>Product subtotal</span>
                      <span className="font-semibold text-[#111111]">
                        {formatMoney(subtotal, itemCurrency)}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs text-gray-600">
                      <span>Delivery fee</span>
                      <span className="font-semibold text-[#111111]">
                        {deliveryPricingLoading
                          ? "Calculating..."
                          : deliveryFee === 0
                            ? "FREE"
                            : formatMoney(deliveryFee, itemCurrency)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-[#E9FBFA] px-3.5 py-3">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[#168E8A]">
                          Total to Pay
                        </p>
                        <p className="mt-0.5 text-[10px] text-gray-500">
                          {itemCurrency}
                        </p>
                      </div>
                      <span className="text-lg font-extrabold tracking-tight text-[#111111]">
                        {formatMoney(orderTotal, itemCurrency)}
                      </span>
                    </div>
                  </div>
                ))}

                {deliveryPricing && currency === "SSP" && validExchangeRate && (
                  <p className="mt-2 text-[11px] text-gray-500">
                    Exchange rate: 1 USD = {exchangeRate.toLocaleString("en-US")} SSP
                  </p>
                )}

                {deliveryPricingLoading && (
                  <p className="mt-2 text-xs text-gray-500">
                    Loading delivery prices...
                  </p>
                )}

                {deliveryPricingError && (
                  <p className="mt-2 rounded-lg bg-red-50 p-3 text-xs text-red-700">
                    {deliveryPricingError} Checkout is unavailable until delivery pricing loads.
                  </p>
                )}

                {!deliveryPricingLoading && deliveryPricing && !supportedCurrency && (
                  <p className="mt-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
                    Checkout currently supports USD and SSP only.
                  </p>
                )}

                {currency === "SSP" && deliveryPricing && !validExchangeRate && (
                  <p className="mt-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
                    SSP checkout is unavailable until Health Focus updates the market exchange rate.
                  </p>
                )}

                {deliveryPricing && subtotal >= threshold && (
                  <p className="mt-2 text-xs font-semibold text-[#168E8A]">
                    Your order qualifies for free delivery.
                  </p>
                )}

                {mixedCurrencies && (
                  <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-800">
                    Your cart contains different currencies. Please return
                    to your cart and order one currency at a time.
                  </p>
                )}
              </div>
            </section>

            {/* Delivery and Payment */}
            <section className="rounded-2xl border border-[#25BDB8]/20 bg-white p-4 shadow-sm sm:p-5">
              <div>
                <h2 className="text-base font-bold text-[#111111]">
                  Delivery Details
                </h2>
                <p className="mt-0.5 text-xs text-gray-500">
                  Where should we deliver your order?
                </p>
              </div>

              <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
                <div>
                  <label htmlFor="deliveryArea" className={labelClass}>
                    Delivery Area
                  </label>
                  <select
                    id="deliveryArea"
                    value={deliveryArea}
                    onChange={(e) =>
                      setDeliveryArea(e.target.value as "juba" | "outside_juba")
                    }
                    className={inputClass}
                    required
                  >
                    <option value="juba">Within Juba</option>
                    <option value="outside_juba">Outside Juba (South Sudan)</option>
                  </select>
                  <p className="mt-1 text-[11px] text-gray-500">
                    {deliveryArea === "juba"
                      ? "Standard delivery fee applies within Juba."
                      : "A town or location is required for deliveries outside Juba."}
                  </p>
                </div>

                {deliveryArea === "outside_juba" && (
                  <div>
                    <label htmlFor="deliveryLocation" className={labelClass}>
                      Town / Location
                    </label>
                    <input
                      id="deliveryLocation"
                      type="text"
                      value={deliveryLocation}
                      onChange={(e) => setDeliveryLocation(e.target.value)}
                      placeholder="Enter your town or location"
                      required
                      maxLength={150}
                      className={inputClass}
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="fullName" className={labelClass}>
                    Full Name
                  </label>
                  <input
                    id="fullName"
                    name="fullName"
                    type="text"
                    value={form.fullName}
                    onChange={handleChange}
                    placeholder="Enter your full name"
                    required
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="phone" className={labelClass}>
                    Phone Number
                  </label>
                  <input
                    id="phone"
                    name="phone"
                    type="tel"
                    value={form.phone}
                    onChange={handleChange}
                    placeholder="Enter your phone number"
                    required
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="address" className={labelClass}>
                    Delivery Address
                  </label>
                  <input
                    id="address"
                    name="address"
                    type="text"
                    value={form.address}
                    onChange={handleChange}
                    placeholder="Enter your delivery address"
                    required
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="notes" className={labelClass}>
                    Additional Notes <span className="font-normal text-gray-400">(Optional)</span>
                  </label>
                  <textarea
                    id="notes"
                    name="notes"
                    value={form.notes}
                    onChange={handleChange}
                    placeholder="Any special delivery instructions?"
                    rows={2}
                    className={`${inputClass} resize-none`}
                  />
                </div>

                {/* Payment Methods */}
                <div className="border-t border-gray-100 pt-4">
                  <h2 className="text-base font-bold text-[#111111]">
                    Payment Method
                  </h2>
                  <p className="mt-0.5 text-xs text-gray-500">
                    Select your preferred payment option.
                  </p>

                  {paymentLoading ? (
                    <div className="mt-3 rounded-lg bg-[#F7F4EC] p-3 text-xs text-gray-500">
                      Loading available payment methods...
                    </div>
                  ) : paymentError ? (
                    <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3">
                      <p className="text-xs text-red-700">
                        {paymentError}
                      </p>
                      <button
                        type="button"
                        onClick={() => window.location.reload()}
                        className="mt-2 text-xs font-semibold text-[#168E8A] underline"
                      >
                        Try again
                      </button>
                    </div>
                  ) : availableMethods.length === 0 ? (
                    <div className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
                      No payment methods are currently available. Please
                      contact Health Focus for assistance.
                    </div>
                  ) : (
                    <div className="mt-3 grid gap-2">
                      {availableMethods.map((method) => {
                        const selected = paymentMethod === method.id;

                        return (
                          <button
                            key={method.id}
                            type="button"
                            onClick={() => {
                              setPaymentMethod(method.id);
                              setPaymentReference("");
                            }}
                            className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
                              selected
                                ? "border-[#25BDB8] bg-[#E9FBFA] ring-1 ring-[#25F4EE]/40"
                                : "border-gray-200 bg-white hover:border-[#25BDB8]"
                            }`}
                          >
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F7F4EC] text-lg">
                              {method.icon}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-xs font-bold text-[#111111]">
                                {method.title}
                              </span>
                              <span className="mt-0.5 block text-[11px] text-gray-500">
                                {method.description}
                              </span>
                            </span>
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                selected
                                  ? "border-[#25BDB8] bg-[#25BDB8] text-white"
                                  : "border-gray-300"
                              }`}
                            >
                              {selected && (
                                <span className="text-[10px]">✓</span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {paymentMethod === "bank_transfer" &&
                    paymentOptions?.bankTransfer && (
                      <div className="mt-3 rounded-xl border border-[#25BDB8]/30 bg-[#E9FBFA] p-3.5">
                        <p className="text-sm font-bold text-[#111111]">
                          Bank Transfer Instructions
                        </p>
                        <div className="mt-2.5 space-y-1.5 text-xs">
                          <p>
                            <span className="text-gray-500">Bank:</span>{" "}
                            <strong>{paymentOptions.bankTransfer.bankName}</strong>
                          </p>
                          <p>
                            <span className="text-gray-500">Account name:</span>{" "}
                            <strong>{paymentOptions.bankTransfer.accountName}</strong>
                          </p>
                          <p>
                            <span className="text-gray-500">Account number:</span>{" "}
                            <strong className="break-all">
                              {paymentOptions.bankTransfer.accountNumber}
                            </strong>
                          </p>
                          <p>
                            <span className="text-gray-500">Currency:</span>{" "}
                            <strong>{paymentOptions.bankTransfer.currency}</strong>
                          </p>
                        </div>
                        <p className="mt-2.5 text-[11px] leading-5 text-gray-600">
                          Transfer the order amount to this account, then
                          enter your transaction reference below. Your
                          payment will be manually verified by our team.
                        </p>
                      </div>
                    )}

                  {paymentMethod === "mtn_mobile_money" &&
                    paymentOptions?.mtn && (
                      <div className="mt-3 rounded-xl border border-[#25BDB8]/30 bg-[#E9FBFA] p-3.5">
                        <p className="text-sm font-bold text-[#111111]">
                          MTN Mobile Money Instructions
                        </p>
                        <div className="mt-2.5 space-y-1.5 text-xs">
                          <p>
                            <span className="text-gray-500">Receiving name:</span>{" "}
                            <strong>{paymentOptions.mtn.accountName}</strong>
                          </p>
                          <p>
                            <span className="text-gray-500">Receiving number:</span>{" "}
                            <strong>{paymentOptions.mtn.number}</strong>
                          </p>
                        </div>
                        <p className="mt-2.5 text-[11px] leading-5 text-gray-600">
                          Send your payment to this number, then enter
                          your transaction reference below. Your payment
                          will be manually verified by our team.
                        </p>
                      </div>
                    )}

                  {(paymentMethod === "bank_transfer" ||
                    paymentMethod === "mtn_mobile_money") && (
                    <div className="mt-3">
                      <label
                        htmlFor="paymentReference"
                        className={labelClass}
                      >
                        Payment Transaction Reference
                      </label>
                      <input
                        id="paymentReference"
                        type="text"
                        value={paymentReference}
                        onChange={(e) =>
                          setPaymentReference(e.target.value)
                        }
                        placeholder="Enter your transaction reference"
                        required
                        maxLength={150}
                        className={inputClass}
                      />
                      <p className="mt-1.5 text-[11px] text-gray-500">
                        Your order will remain pending until our team
                        verifies the payment.
                      </p>
                    </div>
                  )}

                  {paymentMethod === "cash_on_delivery" && (
                    <div className="mt-3 rounded-xl border border-[#25BDB8]/30 bg-[#E9FBFA] p-3.5">
                      <p className="text-xs font-semibold text-[#111111]">
                        Pay when your order arrives.
                      </p>
                      <p className="mt-1 text-[11px] leading-5 text-gray-600">
                        Our team will contact you to confirm your order
                        and delivery arrangements. No transaction
                        reference is needed.
                      </p>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={
                    isSubmitting ||
                    mixedCurrencies ||
                    !deliveryReady ||
                    paymentLoading ||
                    !!paymentError ||
                    !paymentMethod ||
                    availableMethods.length === 0
                  }
                  aria-busy={isSubmitting}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#25BDB8] px-5 py-2 text-sm font-bold text-[#111111] shadow-sm transition hover:bg-[#25F4EE] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {isSubmitting ? (
                    <>
                      <span className="storefront-spinner" aria-hidden="true" />
                      Submitting Order...
                    </>
                  ) : (
                    "Place Order"
                  )}
                </button>

                <p className="text-center text-[11px] text-gray-400">
                  Your order will be submitted for confirmation.
                </p>
              </form>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
