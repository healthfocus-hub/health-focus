"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export default function StorefrontCartButton() {
  const [cartCount, setCartCount] = useState(0);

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

  return (
    <Link
      href="/cart"
      aria-label={`Shopping cart, ${cartCount} items`}
      className="storefront-interactive group relative inline-flex items-center justify-center gap-1.5 rounded-full border border-[#25BDB8] bg-white px-3 py-2 text-xs font-bold text-[#111111] shadow-sm transition-all duration-200 hover:border-[#25F4EE] hover:bg-[#25F4EE] hover:shadow-md sm:gap-2 sm:px-5 sm:py-2.5 sm:text-sm"
    >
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
    </Link>
  );
}
