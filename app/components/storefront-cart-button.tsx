"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getWishlist, refreshWishlistFromCloud } from "@/lib/wishlist";

type StorefrontCartButtonProps = {
  variant?: "default" | "mobile-wishlist" | "mobile-cart";
};

export default function StorefrontCartButton({
  variant = "default",
}: StorefrontCartButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [cartCount, setCartCount] = useState(0);
  const [wishlistCount, setWishlistCount] = useState(0);
  const [wishlistReady, setWishlistReady] = useState(false);

  useEffect(() => {
    function updateWishlistCount() {
      setWishlistCount(getWishlist().length);
    }

    updateWishlistCount();
    window.addEventListener("wishlist-updated", updateWishlistCount);
    window.addEventListener("storage", updateWishlistCount);

    void refreshWishlistFromCloud()
      .catch((error) => {
        console.error("Could not refresh shared Wishlist:", error);
      })
      .finally(() => {
        updateWishlistCount();
        setWishlistReady(true);
      });

    return () => {
      window.removeEventListener("wishlist-updated", updateWishlistCount);
      window.removeEventListener("storage", updateWishlistCount);
    };
  }, []);

  useEffect(() => {
    function updateCartCount() {
      try {
        const savedCart = localStorage.getItem("health-focus-cart");
        const cart = savedCart ? JSON.parse(savedCart) : [];
        const total = Array.isArray(cart)
          ? cart.reduce(
              (sum: number, item: { quantity?: number }) =>
                sum + Math.max(0, Number(item.quantity) || 0),
              0
            )
          : 0;
        setCartCount(total);
      } catch {
        setCartCount(0);
      }
    }

    updateCartCount();
    window.addEventListener("cart-updated", updateCartCount);
    window.addEventListener("storage", updateCartCount);

    return () => {
      window.removeEventListener("cart-updated", updateCartCount);
      window.removeEventListener("storage", updateCartCount);
    };
  }, []);

  function openCart() {
    if (isPending) return;
    startTransition(() => router.push("/cart"));
  }

  if (variant === "mobile-wishlist") {
    return (
      <Link
        href="/wishlist"
        aria-label={`Wishlist, ${wishlistCount} saved items`}
        className="storefront-interactive relative flex min-h-12 flex-col items-center justify-center gap-1 rounded-lg text-[10px] font-semibold text-gray-500"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill={wishlistReady && wishlistCount > 0 ? "#25BDB8" : "none"}
          stroke="#25BDB8"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" />
        </svg>
        {wishlistReady && wishlistCount > 0 && (
          <span className="absolute right-1/4 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#111111] px-1 text-[9px] font-bold text-white">
            {wishlistCount > 99 ? "99+" : wishlistCount}
          </span>
        )}
        <span>Wishlist</span>
      </Link>
    );
  }

  if (variant === "mobile-cart") {
    return (
      <Link
        href="/cart"
        aria-label={`Shopping cart, ${cartCount} items`}
        className="storefront-interactive relative flex h-9 w-9 shrink-0 items-center justify-center text-[#111111] transition-colors hover:text-[#25BDB8]"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-6 w-6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3 3h2l2.2 11.2a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 2-1.6L22 7H6" />
          <circle cx="10" cy="20" r="1" />
          <circle cx="18" cy="20" r="1" />
        </svg>
        {cartCount > 0 && (
          <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#25BDB8] px-1 text-[9px] font-bold text-white">
            {cartCount > 99 ? "99+" : cartCount}
          </span>
        )}
      </Link>
    );
  }

  return (
    <>
    <Link
      href="/wishlist"
      aria-label={`Wishlist, ${wishlistCount} saved items`}
      title="Wishlist"
      className="storefront-interactive relative inline-flex items-center justify-center rounded-full p-1 transition-transform hover:scale-110"
    >
      <svg
        viewBox="0 0 24 24"
        className="h-5 w-5 sm:h-6 sm:w-6"
        fill={wishlistReady && wishlistCount > 0 ? "#E53935" : "#FFFFFF"}
        stroke="#E53935"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" />
      </svg>
      {wishlistReady && wishlistCount > 0 && (
        <span className="absolute -right-1 -top-3 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#25BDB8] px-1 text-[10px] font-bold leading-none text-[#111111]">
          {wishlistCount}
        </span>
      )}
    </Link>
    <button
      type="button"
      onClick={openCart}
      disabled={isPending}
      aria-label={isPending ? "Opening cart" : `Shopping cart, ${cartCount} items`}
      aria-busy={isPending}
      className="storefront-interactive group relative inline-flex items-center justify-center gap-1.5 rounded-full border border-[#25BDB8] bg-white px-3 py-2 text-xs font-bold text-[#111111] shadow-sm transition-all duration-200 hover:border-[#25F4EE] hover:bg-[#25F4EE] hover:shadow-md disabled:cursor-wait sm:gap-2 sm:px-5 sm:py-2.5 sm:text-sm"
    >
      {isPending ? (
        <>
          <span className="storefront-spinner" aria-hidden="true" />
          <span>Opening Cart...</span>
        </>
      ) : (
        <>
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4 sm:h-5 sm:w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 3h2l2.2 11.2a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 2-1.6L22 7H6" />
            <circle cx="10" cy="20" r="1" />
            <circle cx="18" cy="20" r="1" />
          </svg>
          <span>Cart</span>
          {cartCount > 0 && (
            <span
              key={cartCount}
              className="flex h-4 min-w-4 animate-[hf-toast-in_220ms_ease-out] items-center justify-center rounded-full bg-[#25BDB8] px-1 text-[9px] font-black leading-none text-white group-hover:bg-white group-hover:text-[#111111] sm:h-5 sm:min-w-5 sm:text-[10px]"
            >
              {cartCount > 99 ? "99+" : cartCount}
            </span>
          )}
        </>
      )}
    </button>
    </>
  );
}
