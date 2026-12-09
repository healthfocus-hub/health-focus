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

  return (
    <main className="min-h-screen bg-[#F7F4EC] px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-5xl">
        <Link
          href="/cart"
          className="text-sm font-medium text-[#25BDB8] hover:text-[#168E8A]"
        >
          ← Back to Cart
        </Link>

        <div className="mt-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#25BDB8]">
            Health Focus
          </p>
          <h1 className="mt-2 text-3xl font-bold text-[#111111] sm:text-4xl">
            Checkout
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            Complete your delivery and payment information to place your order.
          </p>
        </div>

        {cartLoading ? (
          <div className="mt-10 rounded-3xl bg-white px-6 py-12 text-center">
            <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-[#25BDB8]/20 border-t-[#25BDB8]" />
            <p className="mt-4 text-sm font-medium text-gray-500">
              Preparing your checkout...
            </p>
          </div>
        ) : cart.length === 0 ? (
          <div className="mt-10 rounded-3xl bg-white px-6 py-12 text-center">
            <div className="text-4xl">🛍️</div>
            <h2 className="mt-4 text-xl font-semibold text-[#111111]">
              Your cart is empty
            </h2>
            <p className="mt-2 text-sm text-gray-500">
              Add products before proceeding to checkout.
            </p>
            <Link
              href="/"
              className="mt-6 inline-flex rounded-full bg-[#25BDB8] px-7 py-3 text-sm font-semibold text-white transition hover:bg-[#25F4EE] hover:text-black"
            >
              Explore Products
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <section className="rounded-3xl bg-white p-5 sm:p-7">
              <h2 className="text-lg font-bold text-[#111111]">
                Order Summary
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                {totalItems} {totalItems === 1 ? "item" : "items"} in your order
              </p>

              <div className="mt-6 space-y-5">
                {cart.map((item) => (
                  <div key={item.id} className="flex items-center gap-4">
                    <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-[#F7F4EC]">
                      {item.image_path ? (
                        <img
                          src={item.image_path}
                          alt={item.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-2xl">
                          🌿
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-[#111111]">
                        {item.name}
                      </p>
                      <p className="mt-1 text-sm text-gray-500">
                        Quantity: {item.quantity}
                      </p>
                      <p className="mt-2 text-sm font-semibold text-[#111111]">
                        {formatMoney(
                          item.price * item.quantity,
                          item.currency
                        )}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-6 border-t border-gray-100 pt-5">
                <div className="flex justify-between text-sm text-gray-500">
                  <span>Total items</span>
                  <span>{totalItems}</span>
                </div>

                {currencies.map((currency) => (
                  <div
                    key={currency}
                    className="mt-4 flex justify-between"
                  >
                    <span className="text-sm text-gray-600">
                      Total ({currency})
                    </span>
                    <span className="text-lg font-bold text-[#111111]">
                      {formatMoney(totals[currency], currency)}
                    </span>
                  </div>
                ))}

                {mixedCurrencies && (
                  <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
                    Your cart contains different currencies. Please return
                    to your cart and order one currency at a time.
                  </p>
                )}
              </div>
            </section>

            <section className="rounded-3xl bg-white p-5 sm:p-7">
              <h2 className="text-lg font-bold text-[#111111]">
                Delivery Details
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Please provide accurate delivery information.
              </p>

              <form onSubmit={handleSubmit} className="mt-6 space-y-5">
                <div>
                  <label
                    htmlFor="fullName"
                    className="mb-2 block text-sm font-semibold text-[#222222]"
                  >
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
                    className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none transition focus:border-[#25BDB8] focus:ring-2 focus:ring-[#25F4EE]/30"
                  />
                </div>

                <div>
                  <label
                    htmlFor="phone"
                    className="mb-2 block text-sm font-medium text-[#222222]"
                  >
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
                    className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none transition focus:border-[#25BDB8] focus:ring-2 focus:ring-[#25F4EE]/30"
                  />
                </div>

                <div>
                  <label
                    htmlFor="address"
                    className="mb-2 block text-sm font-medium text-[#222222]"
                  >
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
                    className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none transition focus:border-[#25BDB8] focus:ring-2 focus:ring-[#25F4EE]/30"
                  />
                </div>

                <div>
                  <label
                    htmlFor="notes"
                    className="mb-2 block text-sm font-medium text-[#222222]"
                  >
                    Additional Notes (Optional)
                  </label>
                  <textarea
                    id="notes"
                    name="notes"
                    value={form.notes}
                    onChange={handleChange}
                    placeholder="Any special delivery instructions?"
                    rows={4}
                    className="w-full resize-none rounded-xl border border-gray-200 px-4 py-3 text-sm text-gray-900 placeholder:text-gray-500 placeholder:opacity-100 outline-none transition focus:border-[#25BDB8] focus:ring-2 focus:ring-[#25F4EE]/30"
                  />
                </div>

                <div className="border-t border-gray-100 pt-5">
                  <h2 className="text-lg font-bold text-[#111111]">
                    Payment Method
                  </h2>
                  <p className="mt-1 text-sm text-gray-500">
                    Choose how you would like to pay.
                  </p>

                  {paymentLoading ? (
                    <div className="mt-4 rounded-xl bg-[#F7F4EC] p-4 text-sm text-gray-500">
                      Loading available payment methods...
                    </div>
                  ) : paymentError ? (
                    <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4">
                      <p className="text-sm text-red-700">
                        {paymentError}
                      </p>
                      <button
                        type="button"
                        onClick={() => window.location.reload()}
                        className="mt-3 text-sm font-semibold text-[#168E8A] underline"
                      >
                        Try again
                      </button>
                    </div>
                  ) : availableMethods.length === 0 ? (
                    <div className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
                      No payment methods are currently available. Please
                      contact Health Focus for assistance.
                    </div>
                  ) : (
                    <div className="mt-4 space-y-3">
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
                            className={`flex w-full items-center gap-3 rounded-2xl border p-4 text-left transition ${
                              selected
                                ? "border-[#25BDB8] bg-[#E9FBFA] ring-2 ring-[#25F4EE]/40"
                                : "border-gray-200 bg-white hover:border-[#25BDB8]"
                            }`}
                          >
                            <span className="text-2xl">{method.icon}</span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm font-bold text-[#111111]">
                                {method.title}
                              </span>
                              <span className="mt-1 block text-xs text-gray-500">
                                {method.description}
                              </span>
                            </span>
                            <span
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                                selected
                                  ? "border-[#25BDB8] bg-[#25BDB8] text-white"
                                  : "border-gray-300"
                              }`}
                            >
                              {selected && (
                                <span className="text-xs">✓</span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {paymentMethod === "bank_transfer" &&
                    paymentOptions?.bankTransfer && (
                      <div className="mt-4 rounded-2xl border border-[#25BDB8]/40 bg-[#E9FBFA] p-4">
                        <p className="font-bold text-[#111111]">
                          Bank Transfer Instructions
                        </p>
                        <div className="mt-3 space-y-2 text-sm">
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
                        <p className="mt-3 text-xs leading-5 text-gray-600">
                          Transfer the order amount to this account, then
                          enter your transaction reference below. Your
                          payment will be manually verified by our team.
                        </p>
                      </div>
                    )}

                  {paymentMethod === "mtn_mobile_money" &&
                    paymentOptions?.mtn && (
                      <div className="mt-4 rounded-2xl border border-[#25BDB8]/40 bg-[#E9FBFA] p-4">
                        <p className="font-bold text-[#111111]">
                          MTN Mobile Money Instructions
                        </p>
                        <div className="mt-3 space-y-2 text-sm">
                          <p>
                            <span className="text-gray-500">Receiving name:</span>{" "}
                            <strong>{paymentOptions.mtn.accountName}</strong>
                          </p>
                          <p>
                            <span className="text-gray-500">Receiving number:</span>{" "}
                            <strong>{paymentOptions.mtn.number}</strong>
                          </p>
                        </div>
                        <p className="mt-3 text-xs leading-5 text-gray-600">
                          Send your payment to this number, then enter
                          your transaction reference below. Your payment
                          will be manually verified by our team.
                        </p>
                      </div>
                    )}

                  {(paymentMethod === "bank_transfer" ||
                    paymentMethod === "mtn_mobile_money") && (
                    <div className="mt-4">
                      <label
                        htmlFor="paymentReference"
                        className="mb-2 block text-sm font-semibold text-[#222222]"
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
                        className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none transition focus:border-[#25BDB8] focus:ring-2 focus:ring-[#25F4EE]/30"
                      />
                      <p className="mt-2 text-xs text-gray-500">
                        Your order will remain pending until our team
                        verifies the payment.
                      </p>
                    </div>
                  )}

                  {paymentMethod === "cash_on_delivery" && (
                    <div className="mt-4 rounded-2xl border border-[#25BDB8]/40 bg-[#E9FBFA] p-4">
                      <p className="font-semibold text-[#111111]">
                        Pay when your order arrives.
                      </p>
                      <p className="mt-1 text-xs leading-5 text-gray-600">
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
                    paymentLoading ||
                    !!paymentError ||
                    !paymentMethod ||
                    availableMethods.length === 0
                  }
                  className="w-full rounded-full bg-[#25BDB8] px-6 py-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#25F4EE] hover:text-black disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {isSubmitting ? "Submitting Order..." : "Place Order"}
                </button>

                <p className="text-center text-xs text-gray-400">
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
