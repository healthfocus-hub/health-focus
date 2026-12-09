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

export default function AddToCartButton({
  product,
  quantity,
}: Props) {
  const [added, setAdded] = useState(false);

  function addToCart() {
    try {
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
        cart.push({
          ...product,
          quantity,
        });
      }

      localStorage.setItem("health-focus-cart", JSON.stringify(cart));
      window.dispatchEvent(new Event("cart-updated"));

      setAdded(true);
      window.setTimeout(() => setAdded(false), 1800);
    } catch {
      setAdded(false);
      alert("Unable to add this product to your cart. Please try again.");
    }
  }

  return (
    <button
      type="button"
      onClick={addToCart}
      aria-live="polite"
      className={`mt-1 flex min-h-10 w-full items-center justify-center gap-2 rounded-full px-3 py-2.5 text-[11px] font-bold transition duration-200 active:scale-[0.98] sm:min-h-11 sm:px-4 sm:text-sm ${
        added
          ? "bg-[#111111] text-white"
          : "bg-[#25BDB8] text-[#111111] hover:bg-[#25F4EE]"
      }`}
    >
      {added ? (
        <>
          <span aria-hidden="true">✓</span>
          Added to Cart
        </>
      ) : (
        <>
          <span aria-hidden="true">+</span>
          Add to Cart
        </>
      )}
    </button>
  );
}
