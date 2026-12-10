"use client";

type Props = {
  quantity: number;
  onChange: (quantity: number) => void;
};

export default function QuantitySelector({ quantity, onChange }: Props) {
  return (
    <div className="inline-flex items-center overflow-hidden rounded-full border border-[#BFEDEA] bg-white shadow-sm">
      <button
        type="button"
        onClick={() => onChange(Math.max(1, quantity - 1))}
        disabled={quantity <= 1}
        className="storefront-interactive flex h-12 w-12 items-center justify-center text-xl font-medium text-[#111111] hover:bg-[#E9FAF8] disabled:opacity-30"
        aria-label="Decrease quantity"
      >
        −
      </button>

      <span
        className="min-w-12 text-center text-sm font-bold tabular-nums text-black"
        aria-live="polite"
        aria-label={`Quantity ${quantity}`}
      >
        {quantity}
      </span>

      <button
        type="button"
        onClick={() => onChange(quantity + 1)}
        className="storefront-interactive flex h-12 w-12 items-center justify-center text-xl font-medium text-[#111111] hover:bg-[#E9FAF8]"
        aria-label="Increase quantity"
      >
        +
      </button>
    </div>
  );
}
