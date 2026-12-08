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
    localStorage.setItem(
      "health-focus-cart",
      JSON.stringify(updatedCart)
    );
  }

  function updateQuantity(id: string, change: number) {
    const updatedCart = cart.map((item) =>
      item.id === id
        ? {
            ...item,
            quantity: Math.max(1, item.quantity + change),
          }
        : item
    );

    saveCart(updatedCart);
  }

  function removeItem(id: string) {
    const updatedCart = cart.filter((item) => item.id !== id);
    saveCart(updatedCart);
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
    <main className="min-h-screen bg-[#F7F4EC] px-5 pb-16 pt-8">
      <div className="mx-auto max-w-5xl">

        {/* Header */}
        <div className="grid grid-cols-[minmax(0,1fr)_max-content] items-start gap-2 sm:flex sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#25BDB8]">
              Health Focus
            </p>

            <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#111111]">
              Your Cart
            </h1>

            <p className="mt-2 text-sm text-gray-500">
              Review your selected products.
            </p>
          </div>

          <Link
            href="/"
            className="inline-flex w-max shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-gray-200 bg-white px-2.5 py-2 text-[11px] font-semibold text-gray-700 transition hover:border-[#25BDB8] sm:px-4 sm:py-2.5 sm:text-sm"
          >
            Continue Shopping
          </Link>
        </div>

        {cart.length === 0 ? (
          <div className="mx-auto mt-6 flex min-h-[270px] w-full max-w-[300px] flex-col items-center justify-center rounded-3xl border border-gray-100 bg-white px-5 py-6 text-center shadow-sm sm:mt-10 sm:block sm:min-h-0 sm:max-w-none sm:px-6 sm:py-16">

            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#E9FAF8] text-2xl sm:h-20 sm:w-20 sm:text-3xl">
              🛒
            </div>

            <h2 className="mt-4 text-lg font-bold text-[#111111] sm:mt-6 sm:text-xl">
              Your cart is empty
            </h2>

            <p className="mt-1.5 text-sm text-gray-500 sm:mt-2">
              You haven't added any products yet.
            </p>

            <Link
              href="/"
              className="mt-5 inline-flex rounded-full bg-[#111111] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#25BDB8] hover:text-black sm:mt-7 sm:px-7 sm:py-3.5"
            >
              Explore Products
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_320px]">

            {/* Cart Items */}
            <div className="space-y-4">

              <div className="flex items-center justify-between px-1">
                <h2 className="text-sm font-bold text-[#111111]">
                  Shopping Items
                </h2>

                <span className="text-xs text-gray-500">
                  {totalItems} {totalItems === 1 ? "item" : "items"}
                </span>
              </div>

              {cart.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-5"
                >
                  <div className="flex gap-4">

                    {/* Product Image */}
                    <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#F7F4EC] sm:h-28 sm:w-28">
                      {item.image_path ? (
                        <img
                          src={item.image_path}
                          alt={item.name}
                          className="h-full w-full object-contain p-2"
                        />
                      ) : (
                        <span className="text-3xl">🌿</span>
                      )}
                    </div>

                    {/* Product Information */}
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-bold text-[#111111] sm:text-base">
                        {item.name}
                      </h3>

                      <p className="mt-1 text-sm text-gray-500">
                        {formatMoney(item.price, item.currency)} each
                      </p>

                      {/* Quantity Controls */}
                      <div className="mt-4 flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, -1)}
                          disabled={item.quantity <= 1}
                          aria-label="Decrease quantity"
                          className="flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 text-lg font-medium text-gray-700 transition hover:border-[#25BDB8] hover:bg-[#E9FAF8] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          −
                        </button>

                        <span className="min-w-5 text-center text-sm font-bold text-[#111111]">
                          {item.quantity}
                        </span>

                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, 1)}
                          aria-label="Increase quantity"
                          className="flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 text-lg font-medium text-gray-700 transition hover:border-[#25BDB8] hover:bg-[#E9FAF8]"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Item Subtotal */}
                  <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-4">
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="text-xs font-semibold text-red-500 transition hover:text-red-700"
                    >
                      Remove item
                    </button>

                    <p className="text-sm font-bold text-[#111111]">
                      {formatMoney(
                        item.price * item.quantity,
                        item.currency
                      )}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Order Summary */}
            <aside className="h-fit rounded-2xl border border-gray-100 bg-white p-6 shadow-sm lg:sticky lg:top-6">

              <h2 className="text-lg font-bold text-[#111111]">
                Order Summary
              </h2>

              <div className="mt-6 space-y-4">

                <div className="flex justify-between text-sm text-gray-500">
                  <span>Total items</span>
                  <span>{totalItems}</span>
                </div>

                <div className="h-px bg-gray-100" />

                {Object.entries(currencyTotals).map(
                  ([currency, amount]) => (
                    <div
                      key={currency}
                      className="flex items-center justify-between"
                    >
                      <span className="text-sm font-semibold text-gray-600">
                        Total ({currency})
                      </span>

                      <span className="text-xl font-bold text-[#111111]">
                        {formatMoney(amount, currency)}
                      </span>
                    </div>
                  )
                )}

              </div>

              {hasMixedCurrencies && (
                <p className="mt-5 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-800">
                  Your cart contains different currencies. Please keep products in one currency per order before checkout.
                </p>
              )}

              <button
                type="button"
                disabled={hasMixedCurrencies}
                onClick={() => {
                  window.location.href = "/checkout";
                }}
                className="mt-7 w-full rounded-full bg-[#111111] px-6 py-4 text-sm font-semibold text-white transition hover:bg-[#25BDB8] hover:text-black disabled:cursor-not-allowed disabled:opacity-40"
              >
                Proceed to Checkout
              </button>

              <p className="mt-4 text-center text-xs text-gray-400">
                Your order will be reviewed before confirmation.
              </p>

            </aside>
          </div>
        )}

      </div>
    </main>
  );
}
