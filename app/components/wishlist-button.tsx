"use client";

import { useEffect, useState } from "react";
import {
  getWishlist,
  saveWishlist,
  type WishlistProduct,
} from "@/lib/wishlist";

export default function WishlistButton({
  product,
  className = "",
}: {
  product: WishlistProduct;
  className?: string;
}) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const sync = () => {
      setSaved(getWishlist().some((item) => item.id === product.id));
    };

    sync();
    window.addEventListener("wishlist-updated", sync);
    window.addEventListener("storage", sync);

    return () => {
      window.removeEventListener("wishlist-updated", sync);
      window.removeEventListener("storage", sync);
    };
  }, [product.id]);

  function toggleWishlist() {
    const items = getWishlist();
    const exists = items.some((item) => item.id === product.id);

    const updated = exists
      ? items.filter((item) => item.id !== product.id)
      : [...items, product];

    saveWishlist(updated);
    setSaved(!exists);
  }

  return (
    <button
      type="button"
      onClick={toggleWishlist}
      aria-label={saved ? "Remove from wishlist" : "Add to wishlist"}
      aria-pressed={saved}
      title={saved ? "Remove from wishlist" : "Add to wishlist"}
      className={`storefront-interactive flex h-9 w-9 items-center justify-center rounded-full border border-[#25BDB8]/40 bg-white/95 text-[#111111] shadow-sm transition hover:border-[#25BDB8] hover:bg-[#25F4EE] ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        className="h-5 w-5"
        fill={saved ? "#E53935" : "#FFFFFF"}
        stroke="#E53935"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" />
      </svg>
    </button>
  );
}
