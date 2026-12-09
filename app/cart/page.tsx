"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type CartItem = {
  id: string;
  name: string;
  price: number;
  currency: string;
  image_path: string | null;
  quantity: number;
};

function formatMoney(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
    }).format(amount);
  } catch {
    return `${currency || "USD"} ${amount.toFixed(2)}`;
  }
}

export default function CartPage() {
  const [cart, setCart] = useState<CartItem[]>([]);

  useEffect(() => {
    function loadCart() {
      try {
        const savedCart = localStorage.getItem("health-focus-cart");
        setCart(savedCart ? JSON.parse(savedCart) : []);
      } catch {
        setCart([]);
      }
    }

    loadCart();
    window.addEventListener("cart-updated", loadCart);
    window.addEventListener("storage", loadCart);

    return () => {
      window.removeEventListener("cart-updated", loadCart);
      window.removeEventListener("storage", loadCart);
    };
  }, []);

  function saveCart(updatedCart: CartItem[]) {
    setCart(updatedCart);
    localStorage.setItem("health-focus-cart", JSON.stringify(updatedCart));
    window.dispatchEvent(new Event("cart-updated"));
  }

  function updateQuantity(id: string, change: number) {
    const updatedCart = cart.map((item) =>
      item.id === id
        ? { ...item, quantity: Math.max(1, item.quantity + change) }
        : item
    );

    saveCart(updatedCart);
  }

  function removeItem(id: string) {
    saveCart(cart.filter((item) => item.id !== id));
  }

  const currencyTotals = useMemo(() => {
    return cart.reduce((totals, item) => {
      const currency = item.currency || "USD";
      totals[currency] =
        (totals[currency] || 0) + item.price * item.quantity;
      return totals;
    }, {} as Record<string, number>);
  }, [cart]);

  const currencies = Object.keys(currencyTotals);
  const hasMixedCurrencies = currencies.length > 1;

  const totalItems = cart.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  return (
    <main className="min-h-screen bg-[#F7F4EC] px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#159B96]">
              Health Focus
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#111111] sm:text-4xl">
              Your Cart
            </h1>
            <p className="mt-2 text-sm text-gray-500">
              Review your selected products before checkout.
            </p>
          </div>

          <Link
            href="/"
            className="inline-flex shrink-0 items-center justify-center rounded-full border border-[#25BDB8]/40 bg-white px-3 py-2.5 text-xs font-semibold text-[#111111] shadow-sm transition hover:border-[#25BDB8] hover:bg-[#E9FAF8] sm:px-5 sm:text-sm"
          >
            <span className="mr-1.5">←</span>
            Continue Shopping
          </Link>
        </div>

        {cart.length === 0 ? (
          <div className="mx-auto mt-8 flex min-h-[320px] max-w-2xl flex-col items-center justify-center rounded-3xl border border-[#25BDB8]/15 bg-white px-6 py-12 text-center shadow-sm sm:mt-12">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#E9FAF8] text-4xl">
              🛒
            </div>
            <h2 className="mt-6 text-xl font-bold text-[#111111]">
              Your cart is empty
            </h2>
            <p className="mt-2 max-w-sm text-sm leading-6 text-gray-500">
              You haven't added any products yet. Explore our collections and find what you need.
            </p>
            <Link
              href="/"
              className="mt-7 inline-flex items-center justify-center rounded-full bg-[#25BDB8] px-8 py-3.5 text-sm font-bold text-[#111111] shadow-sm transition hover:bg-[#25F4EE]"
            >
              Explore Products
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid items-start gap-6 min-[900px]:grid-cols-[minmax(0,1fr)_340px]">
            {/* Cart Items */}
            <section className="min-w-0 space-y-4">
              <div className="flex items-center justify-between rounded-2xl border border-[#25BDB8]/15 bg-white px-5 py-4 shadow-sm">
                <h2 className="font-bold text-[#111111]">
                  Shopping Items
                </h2>
                <span className="rounded-full bg-[#E9FAF8] px-3 py-1.5 text-xs font-bold text-[#147F7B]">
                  {totalItems} {totalItems === 1 ? "item" : "items"}
                </span>
              </div>

              {cart.map((item) => (
                <article
                  key={item.id}
                  className="overflow-hidden rounded-2xl border border-[#25BDB8]/15 bg-white p-4 shadow-sm transition hover:border-[#25BDB8]/40 hover:shadow-md sm:p-5"
                >
                  <div className="flex gap-3 sm:gap-5">
                    {/* Product Image */}
                    <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#F7F4EC] sm:h-32 sm:w-32">
                      {item.image_path ? (
                        <img
                          src={item.image_path}
                          alt={item.name}
                          className="h-full w-full object-contain p-2.5"
                        />
                      ) : (
                        <span className="text-3xl">🌿</span>
                      )}
                    </div>

                    {/* Product Details */}
                    <div className="min-w-0 flex-1">
                      <h3 className="line-clamp-2 text-sm font-bold leading-5 text-[#111111] sm:text-base">
                        {item.name}
                      </h3>

                      <p className="mt-1.5 text-sm font-semibold text-[#159B96]">
                        {formatMoney(item.price, item.currency)}
                        <span className="font-normal text-gray-400"> / each</span>
                      </p>

                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <div className="inline-flex items-center rounded-full border border-[#25BDB8]/30 bg-[#F7F4EC] p-1">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, -1)}
                            disabled={item.quantity <= 1}
                            aria-label="Decrease quantity"
                            className="flex h-8 w-8 items-center justify-center rounded-full text-lg font-semibold text-[#111111] transition hover:bg-[#25F4EE] disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            −
                          </button>

                          <span className="min-w-9 text-center text-sm font-bold tabular-nums text-[#111111]">
                            {item.quantity}
                          </span>

                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, 1)}
                            aria-label="Increase quantity"
                            className="flex h-8 w-8 items-center justify-center rounded-full text-lg font-semibold text-[#111111] transition hover:bg-[#25F4EE]"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Item Footer */}
                  <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3">
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="inline-flex items-center gap-1.5 rounded-full px-2 py-1.5 text-xs font-semibold text-red-500 transition hover:bg-red-50 hover:text-red-700"
                    >
                      <span aria-hidden="true">×</span>
                      Remove item
                    </button>

                    <div className="text-right">
                      <p className="text-[10px] font-medium uppercase tracking-wider text-gray-400">
                        Subtotal
                      </p>
                      <p className="mt-0.5 text-base font-bold text-[#111111]">
                        {formatMoney(
                          item.price * item.quantity,
                          item.currency
                        )}
                      </p>
                    </div>
                  </div>
                </article>
              ))}
            </section>

            {/* Order Summary */}
            <aside className="h-fit rounded-2xl border border-[#25BDB8]/20 bg-white p-5 shadow-sm sm:p-6 min-[900px]:sticky min-[900px]:top-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#111111]">
                  Order Summary
                </h2>
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E9FAF8] text-lg">
                  🧾
                </span>
              </div>

              <div className="mt-6 space-y-4">
                <div className="flex justify-between text-sm text-gray-500">
                  <span>Total items</span>
                  <span className="font-semibold text-[#111111]">
                    {totalItems}
                  </span>
                </div>

                <div className="h-px bg-gray-100" />

                {Object.entries(currencyTotals).map(([currency, amount]) => (
                  <div
                    key={currency}
                    className="flex items-center justify-between gap-3"
                  >
                    <span className="text-sm font-semibold text-gray-600">
                      Total ({currency})
                    </span>
                    <span className="text-xl font-bold tracking-tight text-[#159B96]">
                      {formatMoney(amount, currency)}
                    </span>
                  </div>
                ))}
              </div>

              {hasMixedCurrencies && (
                <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">
                  Your cart contains different currencies. Please keep products in one currency per order before checkout.
                </p>
              )}

              <button
                type="button"
                disabled={hasMixedCurrencies}
                onClick={() => {
                  window.location.href = "/checkout";
                }}
                className="mt-7 w-full rounded-full bg-[#25BDB8] px-6 py-4 text-sm font-bold text-[#111111] shadow-sm transition hover:bg-[#25F4EE] hover:shadow-md active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Proceed to Checkout
                <span className="ml-2">→</span>
              </button>

              <div className="mt-5 flex items-start justify-center gap-2 border-t border-gray-100 pt-4">
                <span className="text-[#159B96]">✓</span>
                <p className="text-center text-xs leading-5 text-gray-400">
                  Your order will be reviewed before confirmation.
                </p>
              </div>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
