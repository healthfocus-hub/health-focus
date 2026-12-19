"use client";
import Image from "next/image";

import Link from "next/link";
import ProductSearch from "@/app/components/product-search";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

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

type SearchProduct = {
  id: string;
  name: string;
  slug: string;
  price: number;
  currency: string;
  image_path: string | null;
};

export default function CartPage({
  searchProducts,
}: {
  searchProducts: SearchProduct[];
}) {
  const router = useRouter();
  const [isNavigating, startNavigation] = useTransition();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartLoaded, setCartLoaded] = useState(false);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    function loadCart() {
      try {
        const savedCart = localStorage.getItem("health-focus-cart");
        setCart(savedCart ? JSON.parse(savedCart) : []);
      } catch {
        setCart([]);
      } finally {
        setCartLoaded(true);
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
    try {
      localStorage.setItem("health-focus-cart", JSON.stringify(updatedCart));
      setCart(updatedCart);
      window.dispatchEvent(new Event("cart-updated"));
      return true;
    } catch {
      setFeedback("We couldn't update your cart. Please try again.");
      return false;
    }
  }

  function updateQuantity(id: string, change: number) {
    const updatedCart = cart.map((item) =>
      item.id === id
        ? { ...item, quantity: Math.max(1, item.quantity + change) }
        : item
    );

    if (saveCart(updatedCart)) {
      setFeedback("Cart updated successfully.");
    }
  }

  function removeItem(id: string) {
    const item = cart.find((product) => product.id === id);
    if (!item) return;

    if (saveCart(cart.filter((product) => product.id !== id))) {
      setFeedback(`${item.name} removed from your cart.`);
    }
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

  const totalItems = cart.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  return (
    <main className="min-h-screen bg-[#F7F4EC] px-4 pb-16 pt-4 sm:px-6 sm:pt-10">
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
            <ProductSearch products={searchProducts} variant="shop" />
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

      <div className="mx-auto max-w-6xl">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#25BDB8]">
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
            className="storefront-interactive inline-flex shrink-0 items-center justify-center rounded-full border border-[#25BDB8]/40 bg-white px-3 py-2.5 text-xs font-semibold text-[#111111] shadow-sm sm:px-5 sm:text-sm"
          >
            <span className="mr-1.5">←</span>
            Continue Shopping
          </Link>
        </div>

        {feedback && (
          <p
            role="status"
            aria-live="polite"
            className="storefront-toast mt-5 rounded-xl border border-[#25BDB8]/25 bg-white px-4 py-3 text-sm font-medium text-[#147F7B]"
          >
            {feedback}
          </p>
        )}

        {!cartLoaded ? (
          <div className="mt-8 space-y-4">
            <div className="storefront-skeleton h-16 w-full" />
            <div className="storefront-skeleton h-36 w-full" />
            <div className="storefront-skeleton h-36 w-full" />
          </div>
        ) : cart.length === 0 ? (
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
              className="storefront-interactive mt-7 inline-flex items-center justify-center rounded-full bg-[#25BDB8] px-8 py-3.5 text-sm font-bold text-[#111111] shadow-sm hover:bg-[#25F4EE]"
            >
              Explore Products
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-8 grid items-start gap-6 min-[900px]:grid-cols-[minmax(0,1fr)_340px]">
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
                    className="overflow-hidden rounded-2xl border border-[#25BDB8]/15 bg-white p-4 shadow-sm transition duration-200 hover:border-[#25BDB8]/40 hover:shadow-md sm:p-5"
                  >
                    <div className="flex gap-3 sm:gap-5">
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

                      <div className="min-w-0 flex-1">
                        <h3 className="line-clamp-2 text-sm font-bold leading-5 text-[#111111] sm:text-base">
                          {item.name}
                        </h3>

                        <p className="mt-1.5 text-sm font-semibold text-[#25BDB8]">
                          {formatMoney(item.price, item.currency)}
                          <span className="font-normal text-gray-400">
                            {" "} / each
                          </span>
                        </p>

                        <div className="mt-4 inline-flex items-center rounded-full border border-[#25BDB8]/30 bg-[#F7F4EC] p-1">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, -1)}
                            disabled={item.quantity <= 1}
                            aria-label={`Decrease quantity of ${item.name}`}
                            className="storefront-interactive flex h-8 w-8 items-center justify-center rounded-full text-lg font-semibold text-[#111111] hover:bg-[#25F4EE] disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            −
                          </button>

                          <span className="min-w-9 text-center text-sm font-bold tabular-nums text-[#111111]">
                            {item.quantity}
                          </span>

                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, 1)}
                            aria-label={`Increase quantity of ${item.name}`}
                            className="storefront-interactive flex h-8 w-8 items-center justify-center rounded-full text-lg font-semibold text-[#111111] hover:bg-[#25F4EE]"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3">
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="storefront-interactive inline-flex items-center gap-1.5 rounded-full px-2 py-1.5 text-xs font-semibold text-red-500 hover:bg-red-50 hover:text-red-700"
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

              <aside className="rounded-2xl border border-[#25BDB8]/20 bg-white p-5 shadow-sm min-[900px]:sticky min-[900px]:top-6">
                <h2 className="text-lg font-bold text-[#111111]">
                  Order Summary
                </h2>

                <div className="mt-5 flex items-center justify-between border-b border-gray-100 pb-4 text-sm">
                  <span className="text-gray-500">Total items</span>
                  <span className="font-semibold text-[#111111]">
                    {totalItems}
                  </span>
                </div>

                <div className="space-y-3 py-4">
                  {currencies.map((currency) => (
                    <div
                      key={currency}
                      className="flex items-center justify-between gap-3 text-sm"
                    >
                      <span className="text-gray-500">
                        Total ({currency})
                      </span>
                      <span className="font-bold text-[#111111]">
                        {formatMoney(currencyTotals[currency], currency)}
                      </span>
                    </div>
                  ))}
                </div>

                {currencies.length > 1 && (
                  <p className="mb-4 rounded-xl bg-[#F7F4EC] p-3 text-xs leading-5 text-gray-600">
                    Your cart contains different currencies. Each total is shown separately.
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (!isNavigating) {
                      startNavigation(() => router.push("/checkout"));
                    }
                  }}
                  disabled={isNavigating}
                  aria-busy={isNavigating}
                  className="storefront-interactive flex w-full items-center justify-center gap-2 rounded-full bg-[#25BDB8] px-5 py-3 text-sm font-bold text-[#111111] shadow-sm hover:bg-[#25F4EE] disabled:cursor-wait disabled:opacity-70"
                >
                  {isNavigating ? (
                    <>
                      <span className="storefront-spinner" aria-hidden="true" />
                      Opening Checkout...
                    </>
                  ) : (
                    <>
                      Proceed to Checkout
                      <span aria-hidden="true">→</span>
                    </>
                  )}
                </button>

                <p className="mt-4 text-center text-xs leading-5 text-gray-400">
                  Your order details will be reviewed at checkout.
                </p>

              </aside>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
