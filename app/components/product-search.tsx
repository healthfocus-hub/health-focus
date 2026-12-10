"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

type Product = {
  id: string;
  name: string;
  slug: string;
  price: number;
  currency: string;
  image_path: string | null;
};

type ProductSearchProps = {
  products: Product[];
  variant?: "home" | "shop" | "category" | "video";
};

export default function ProductSearch({
  products,
  variant = "video",
}: ProductSearchProps) {
  const [query, setQuery] = useState("");

  const isSolid = variant === "shop" || variant === "category";
  const isHome = variant === "home";
  const hasQuery = Boolean(query.trim());

  const results = useMemo(() => {
    const search = query.trim().toLowerCase();

    if (!search) return [];

    return products
      .filter((product) =>
        product.name.toLowerCase().includes(search)
      )
      .slice(0, 8);
  }, [products, query]);

  return (
    <div className="relative z-30 w-full">
      <div
        className={`flex w-full items-center gap-2 rounded-full transition-all duration-200 sm:rounded-2xl ${isSolid ? "h-9 px-3 sm:gap-2 sm:px-3 sm:py-2" : isHome ? "h-9 px-3 sm:h-auto sm:gap-3 sm:px-4 sm:py-3" : "h-10 px-4 sm:gap-3 sm:px-4 sm:py-3"} ${
          isSolid
            ? "border border-[#25BDB8] bg-white shadow-sm focus-within:border-[#25BDB8] focus-within:ring-2 focus-within:ring-[#25BDB8]/15"
            : isHome
              ? "border border-[#25BDB8]/70 bg-white/90 shadow-sm focus-within:border-[#25BDB8] focus-within:ring-2 focus-within:ring-[#25BDB8]/15"
              : "border border-white/60 bg-transparent shadow-sm focus-within:border-white/90 sm:bg-white sm:shadow-sm sm:focus-within:border-[#25BDB8] sm:focus-within:ring-2 sm:focus-within:ring-[#25BDB8]/15"
        }`}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="25"
          height="25"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`h-5 w-5 shrink-0 sm:h-[21px] sm:w-[21px] ${
            isSolid || isHome
              ? "text-[#25BDB8]"
              : "text-white/80 sm:text-gray-400"
          }`}
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.35-4.35" />
        </svg>

        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search health products..."
          aria-label="Search health products"
          aria-controls="health-focus-search-results"
          aria-expanded={hasQuery}
          className={`product-search-input h-full min-w-0 w-full appearance-none border-0 bg-transparent text-sm outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-0 sm:text-sm ${
            isSolid || isHome
              ? "font-medium text-[#111111] placeholder:text-gray-500 placeholder:opacity-100"
              : "text-white placeholder:text-white/75 sm:text-gray-900 sm:placeholder:text-gray-400"
          }`}
        />

        {hasQuery && (
          <button
            type="button"
            onClick={() => setQuery("")}
            className={`storefront-interactive shrink-0 rounded-full px-2 py-1 text-xs font-semibold sm:text-sm ${
              isSolid || isHome
                ? "text-[#25BDB8] hover:bg-[#E9FAF8]"
                : "text-white/80 hover:bg-white/10 hover:text-white sm:text-gray-500 sm:hover:text-gray-900"
            }`}
            aria-label="Clear search"
          >
            Clear
          </button>
        )}
      </div>

      {hasQuery && (
        <div
          id="health-focus-search-results"
          className="absolute left-0 right-0 top-full mt-2 max-h-80 animate-[hf-toast-in_180ms_ease-out] overflow-y-auto rounded-xl border border-[#BFEDEA] bg-white p-1.5 shadow-xl sm:max-h-96 sm:rounded-2xl sm:p-2"
        >
          <div
            className="flex items-center justify-between px-3 py-2"
            aria-live="polite"
          >
            <span className="text-xs font-semibold text-gray-500">
              Search results
            </span>
            <span className="text-xs font-bold text-[#25BDB8]">
              {results.length > 0
                ? `${results.length} found`
                : "0 found"}
            </span>
          </div>

          {results.length > 0 ? (
            results.map((product) => (
              <Link
                key={product.id}
                href={`/products/${product.slug}`}
                onClick={() => setQuery("")}
                className="storefront-interactive flex items-center gap-3 rounded-lg p-2.5 transition hover:bg-[#E9FAF8] sm:rounded-xl sm:p-3"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-100 sm:h-14 sm:w-14 sm:rounded-xl">
                  {product.image_path ? (
                    <img
                      src={product.image_path}
                      alt={product.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-xl">🌿</span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-gray-900">
                    {product.name}
                  </p>
                  <p className="mt-1 text-xs font-medium text-[#25BDB8] sm:text-sm">
                    {product.currency}{" "}
                    {Number(product.price).toFixed(2)}
                  </p>
                </div>

                <span className="text-[#25BDB8]" aria-hidden="true">
                  →
                </span>
              </Link>
            ))
          ) : (
            <div className="px-4 py-6 text-center">
              <span className="text-2xl" aria-hidden="true">
                🔎
              </span>
              <p className="mt-2 text-sm font-semibold text-gray-700">
                No matching products found
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Try another product name.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
