"use client";

import { useState } from "react";

type Product = {
  id: string;
  name: string;
  price: number;
  currency: string;
  image_path: string | null;
};

type Props = {
  product: Product;
  quantity: number;
};

type Status = "idle" | "loading" | "added" | "error";

export default function AddToCartButton({ product, quantity }: Props) {
  const [status, setStatus] = useState<Status>("idle");

  async function addToCart() {
    if (status === "loading") return;

    setStatus("loading");

    try {
      // Keep the loading feedback visible long enough to be noticed.
      await new Promise((resolve) => window.setTimeout(resolve, 700));

      const savedCart = localStorage.getItem("health-focus-cart");
      const cart = savedCart ? JSON.parse(savedCart) : [];

      if (!Array.isArray(cart)) {
        throw new Error("Invalid cart data");
      }

      const existingItem = cart.find(
        (item: { id: string }) => item.id === product.id
      );

      if (existingItem) {
        existingItem.quantity += quantity;
      } else {
        cart.push({ ...product, quantity });
      }

      localStorage.setItem("health-focus-cart", JSON.stringify(cart));
      window.dispatchEvent(new Event("cart-updated"));

      setStatus("added");
      window.setTimeout(() => setStatus("idle"), 2200);
    } catch {
      setStatus("error");
      window.setTimeout(() => setStatus("idle"), 3000);
    }
  }

  return (
    <div className="mt-1 w-full">
      <button
        type="button"
        onClick={addToCart}
        disabled={status === "loading"}
        aria-live="polite"
        aria-busy={status === "loading"}
        className={`storefront-interactive flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold transition-all duration-200 disabled:cursor-wait sm:text-sm ${
          status === "added"
            ? "bg-[#111111] text-white"
            : status === "error"
              ? "bg-red-100 text-red-700"
              : status === "loading"
                ? "bg-[#DDF5EF] text-[#168C87]"
                : "bg-[#25BDB8] text-[#111111] hover:bg-[#25F4EE]"
        }`}
      >
        {status === "loading" ? (
          <>
            <span
              aria-hidden="true"
              className="h-4 w-4 animate-spin rounded-full border-2 border-[#168C87]/30 border-t-[#168C87]"
            />
            Adding to Cart...
          </>
        ) : status === "added" ? (
          <>
            <span
              className="animate-[hf-toast-in_220ms_ease-out] text-base"
              aria-hidden="true"
            >
              ✓
            </span>
            Added to Cart
          </>
        ) : status === "error" ? (
          <>Couldn't add item. Try again.</>
        ) : (
          <>
            <span aria-hidden="true" className="text-base">
              +
            </span>
            Add to Cart
          </>
        )}
      </button>

      <p
        role="status"
        aria-live="polite"
        className={`mt-2 text-center text-xs font-medium transition-all duration-200 ${
          status === "added"
            ? "translate-y-0 text-[#168C87] opacity-100"
            : status === "error"
              ? "translate-y-0 text-red-600 opacity-100"
              : "pointer-events-none h-0 translate-y-1 overflow-hidden opacity-0"
        }`}
      >
        {status === "added"
          ? `${product.name} was added to your cart.`
          : status === "error"
            ? "Please try adding this product again."
            : ""}
      </p>
    </div>
  );
}
