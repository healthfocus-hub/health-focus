"use client";
import Image from "next/image";

import Link from "next/link";
import ProductSearch from "@/app/components/product-search";
import { FormEvent, useState } from "react";

type TrackingHistoryItem = {
  oldStatus: string;
  newStatus: string;
  createdAt: string;
};

type TrackingResult = {
  order: {
    orderNumber: string;
    status: string;
    createdAt: string;
    subtotal: number;
    deliveryFee: number;
    total: number;
    currency: string;
    deliveryArea: string | null;
    deliveryLocation: string | null;
    exchangeRateUsed: number | null;
  };
  history: TrackingHistoryItem[];
};

const STATUS_LABELS: Record<string, string> = {
  pending_confirmation: "Pending confirmation",
  confirmed: "Order confirmed",
  preparing: "Preparing your order",
  out_for_delivery: "Out for delivery",
  ready_for_pickup: "Ready for pickup",
  completed: "Completed",
  cancelled: "Cancelled",
};

function statusLabel(status: string) {
  return (
    STATUS_LABELS[status] ??
    status.replaceAll("_", " ").replace(/\b\w/g, (letter) =>
      letter.toUpperCase()
    )
  );
}

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return date.toLocaleString();
}

function formatMoney(amount: number, currency: string) {
  return `${amount.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${currency}`;
}

type Product = {
  id: string;
  name: string;
  slug: string;
  price: number;
  currency: string;
  image_path: string | null;
};

export default function TrackOrderPage({ products }: { products: Product[] }) {
  const [orderNumber, setOrderNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [result, setResult] = useState<TrackingResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setResult(null);
    setLoading(true);

    try {
      const response = await fetch("/api/order-tracking", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        cache: "no-store",
        body: JSON.stringify({
          orderNumber,
          phone,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Unable to find your order.");
        return;
      }

      setResult(data as TrackingResult);
    } catch {
      setError("Connection problem. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#F7F4EC] px-4 py-4 text-[#111111] sm:px-6 sm:py-10">
      <header className="-mx-4 -mt-4 mb-5 w-[calc(100%+2rem)] border-b border-gray-100 bg-white sm:hidden">
        <div className="flex w-full items-center gap-2 px-3 py-2">
          <Link href="/" aria-label="Health Focus home" className="shrink-0">
            <Image
              src="/health-focus-logo.png"
              alt="Health Focus"
              width={96}
              height={96}
              priority
              className="h-10 w-10 object-contain"
            />
          </Link>

          <div className="min-w-0 flex-1">
            <ProductSearch products={products} variant="shop" />
          </div>

          <Link
            href="/help"
            aria-label="Help Centre"
            className="storefront-interactive flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#25BDB8] hover:bg-[#E9FAF8]"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="M9.09 9a3 3 0 0 1 5.82 1c0 2-3 3-3 3" />
              <path d="M12 17h.01" />
            </svg>
          </Link>
        </div>
      </header>

      <div className="mx-auto w-full max-w-2xl">
        <Link
          href="/"
          className="hidden items-center text-sm font-semibold text-[#168E8A] hover:text-[#111111] sm:inline-flex"
        >
          ← Back to Health Focus
        </Link>

        <header className="mt-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#25F4EE]/30">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="#168E8A"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-7 w-7"
              aria-hidden="true"
            >
              <path d="M3 7h11v10H3z" />
              <path d="M14 10h4l3 3v4h-7z" />
              <circle cx="7.5" cy="19" r="1.5" />
              <circle cx="17.5" cy="19" r="1.5" />
            </svg>
          </div>

          <p className="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-[#168E8A]">
            Health Focus
          </p>

          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">
            Track Your Order
          </h1>

          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-gray-600">
            Enter your order number and the phone number you used at checkout
            to see your latest order updates.
          </p>
        </header>

        <section className="mt-8 rounded-3xl border border-[#25BDB8]/15 bg-white p-5 shadow-sm sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="orderNumber"
                className="mb-2 block text-sm font-semibold"
              >
                Order number
              </label>

              <input
                id="orderNumber"
                type="text"
                value={orderNumber}
                onChange={(event) => setOrderNumber(event.target.value)}
                placeholder="Example: HF-1234567890-12345678"
                autoComplete="off"
                required
                maxLength={80}
                className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#25BDB8] focus:ring-0"
              />
            </div>

            <div>
              <label
                htmlFor="phone"
                className="mb-2 block text-sm font-semibold"
              >
                Checkout phone number
              </label>

              <input
                id="phone"
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="Enter the same phone number used at checkout"
                autoComplete="tel"
                required
                maxLength={40}
                className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#25BDB8] focus:ring-0"
              />
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-[#25BDB8] px-6 py-3 font-semibold text-[#111111] transition hover:bg-[#25F4EE] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Checking order..." : "Track Order"}
            </button>
          </form>
        </section>

        {result && (
          <section
            aria-live="polite"
            className="mt-6 rounded-3xl border border-[#25BDB8]/15 bg-white p-5 shadow-sm sm:p-8"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Order number
                </p>
                <h2 className="mt-1 break-all text-xl font-bold">
                  {result.order.orderNumber}
                </h2>
              </div>

              <span className="rounded-full bg-[#E9FBFA] px-3 py-2 text-xs font-semibold text-[#168E8A]">
                {statusLabel(result.order.status)}
              </span>
            </div>

            <div className="mt-5 rounded-xl bg-[#F7F4EC] p-4">
              <p className="text-xs font-medium text-gray-500">
                CURRENT ORDER STATUS
              </p>
              <p className="mt-1 text-lg font-bold text-[#168E8A]">
                {statusLabel(result.order.status)}
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Placed: {formatDate(result.order.createdAt)}
              </p>
            </div>

            <div className="mt-6 rounded-2xl border border-[#25BDB8]/20 p-4 sm:p-5">
              <h3 className="font-bold">Order payment summary</h3>

              <div className="mt-4 space-y-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-gray-600">Product subtotal</span>
                  <span className="font-medium tabular-nums">
                    {formatMoney(result.order.subtotal, result.order.currency)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-gray-600">
                    Delivery ({result.order.deliveryArea === "outside_juba"
                      ? "Outside Juba"
                      : "Juba"})
                  </span>
                  <span className="font-medium tabular-nums">
                    {result.order.deliveryFee === 0
                      ? "FREE"
                      : formatMoney(
                          result.order.deliveryFee,
                          result.order.currency
                        )}
                  </span>
                </div>

                {result.order.deliveryArea === "outside_juba" &&
                  result.order.deliveryLocation && (
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-gray-600">Delivery location</span>
                      <span className="text-right font-medium">
                        {result.order.deliveryLocation}
                      </span>
                    </div>
                  )}

                <div className="border-t border-gray-200 pt-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-bold">Total amount</span>
                    <span className="text-lg font-bold text-[#168E8A] tabular-nums">
                      {formatMoney(result.order.total, result.order.currency)}
                    </span>
                  </div>
                </div>
              </div>

              {result.order.exchangeRateUsed && (
                <p className="mt-4 border-t border-gray-100 pt-3 text-xs leading-5 text-gray-500">
                  Exchange rate used: 1 USD ={" "}
                  {result.order.exchangeRateUsed.toLocaleString()} SSP.
                  This is the rate recorded when your order was placed.
                </p>
              )}
            </div>

            <h3 className="mt-7 font-bold">Order updates</h3>

            <div className="mt-5 space-y-5">
              <div className="flex gap-3">
                <div className="mt-1 h-3 w-3 shrink-0 rounded-full bg-[#25BDB8]" />
                <div>
                  <p className="font-semibold">Order received</p>
                  <p className="mt-1 text-xs text-gray-500">
                    {formatDate(result.order.createdAt)}
                  </p>
                </div>
              </div>

              {result.history.map((item, index) => (
                <div
                  key={`${item.createdAt}-${index}`}
                  className="flex gap-3"
                >
                  <div className="mt-1 h-3 w-3 shrink-0 rounded-full bg-[#25BDB8]" />
                  <div>
                    <p className="font-semibold">
                      {statusLabel(item.newStatus)}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      {formatDate(item.createdAt)}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <p className="mt-7 border-t border-gray-100 pt-5 text-sm leading-6 text-gray-500">
              Our team will contact you if we need any additional information
              about your order.
            </p>

            <button
              type="button"
              onClick={() => {
                setResult(null);
                setError("");
              }}
              className="mt-5 text-sm font-semibold text-[#168E8A] hover:underline"
            >
              Track another order
            </button>
          </section>
        )}

        <p className="mt-8 text-center text-xs text-gray-500">
          Health Focus — Your health. Our focus.
        </p>
      </div>
    </main>
  );
}
