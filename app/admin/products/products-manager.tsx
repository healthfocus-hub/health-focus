"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

type Product = {
  id: string;
  name: string;
  slug: string;
  price: number;
  currency: string;
  status: string;
  is_featured: boolean;
  is_new: boolean;
  image_path: string | null;
  category_id: string;
  track_inventory: boolean;
  stock_quantity: number;
  low_stock_threshold: number;
};

type Category = {
  id: string;
  name: string;
};

function getInventoryStatus(product: Product) {
  if (!product.track_inventory) {
    return {
      label: "Not tracked",
      className: "bg-[#F7F4EC] text-[#111111]/75",
    };
  }

  if (product.stock_quantity <= 0) {
    return {
      label: "Out of stock",
      className: "border border-[#25BDB8]/30 bg-[#F7F4EC] text-[#111111]",
    };
  }

  if (product.stock_quantity <= product.low_stock_threshold) {
    return {
      label: "Low stock",
      className: "bg-[#25F4EE]/20 text-[#111111]",
    };
  }

  return {
    label: "In stock",
    className: "bg-[#25BDB8]/15 text-[#111111]",
  };
}

export default function ProductsManager({
  products,
  categories,
}: {
  products: Product[];
  categories: Category[];
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesSearch = product.name
        .toLowerCase()
        .includes(search.toLowerCase().trim());

      const matchesCategory =
        category === "all" || product.category_id === category;

      const matchesStatus =
        status === "all" || product.status === status;

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [products, search, category, status]);

  const publishedCount = products.filter(
    (product) => product.status === "published"
  ).length;

  const draftCount = products.filter(
    (product) => product.status === "draft"
  ).length;

  const trackedProducts = products.filter(
    (product) => product.track_inventory
  );

  const lowStockCount = trackedProducts.filter(
    (product) =>
      product.stock_quantity > 0 &&
      product.stock_quantity <= product.low_stock_threshold
  ).length;

  const outOfStockCount = trackedProducts.filter(
    (product) => product.stock_quantity <= 0
  ).length;

  function clearFilters() {
    setSearch("");
    setCategory("all");
    setStatus("all");
  }

  return (
    <section className="mt-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div className="flex min-h-[76px] items-center justify-between rounded-xl border border-[#25BDB8]/20 border-l-[3px] border-l-[#25BDB8] bg-white px-3 py-3 shadow-sm">
          <p className="text-xs font-semibold text-gray-500 sm:text-sm">Total Products</p>
          <p className="text-2xl font-extrabold tabular-nums text-[#25BDB8]">
            {products.length}
          </p>
        </div>

        <div className="flex min-h-[76px] items-center justify-between rounded-xl border border-[#25BDB8]/20 border-l-[3px] border-l-[#25F4EE] bg-white px-3 py-3 shadow-sm">
          <p className="text-xs font-semibold text-gray-500 sm:text-sm">Published</p>
          <p className="text-2xl font-extrabold tabular-nums text-[#25BDB8]">
            {publishedCount}
          </p>
        </div>

        <div className="flex min-h-[76px] items-center justify-between rounded-xl border border-[#25BDB8]/20 border-l-[3px] border-l-[#25BDB8] bg-white px-3 py-3 shadow-sm">
          <p className="text-xs font-semibold text-gray-500 sm:text-sm">Drafts</p>
          <p className="text-2xl font-extrabold tabular-nums text-[#111111]">
            {draftCount}
          </p>
        </div>

        <div className="flex min-h-[76px] items-center justify-between rounded-xl border border-[#25BDB8]/20 border-l-[3px] border-l-[#25F4EE] bg-white px-3 py-3 shadow-sm">
          <p className="text-xs font-semibold text-gray-500 sm:text-sm">Low Stock</p>
          <p className="text-2xl font-extrabold tabular-nums text-[#111111]">
            {lowStockCount}
          </p>
        </div>

        <div className="flex min-h-[76px] items-center justify-between rounded-xl border border-[#25BDB8]/20 border-l-[3px] border-l-[#25BDB8] bg-white px-3 py-3 shadow-sm">
          <p className="text-xs font-semibold text-gray-500 sm:text-sm">Out of Stock</p>
          <p className="text-2xl font-extrabold tabular-nums text-[#111111]">
            {outOfStockCount}
          </p>
        </div>
      </div>

      <div className="mt-8 rounded-2xl border border-[#25BDB8]/15 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold">Find Products</h2>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search product name..."
            className="w-full rounded-xl border border-[#25BDB8]/25 px-4 py-3 text-sm outline-none focus:border-[#25BDB8] focus:ring-2 focus:ring-[#25F4EE]/30"
          />

          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="w-full rounded-xl border border-[#25BDB8]/25 bg-white px-4 py-3 text-sm"
          >
            <option value="all">All Categories</option>
            {categories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="w-full rounded-xl border border-[#25BDB8]/25 bg-white px-4 py-3 text-sm"
          >
            <option value="all">All Statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-[#111111]/60">
            Showing {filteredProducts.length} of {products.length} products
          </p>

          <button
            type="button"
            onClick={clearFilters}
            className="text-sm font-medium text-[#111111]/75 underline underline-offset-4 hover:text-[#25BDB8]"
          >
            Clear filters
          </button>
        </div>
      </div>

      <div className="mt-8 overflow-hidden rounded-2xl bg-white">
        <div className="border-b border-[#25BDB8]/15 px-5 py-5">
          <h2 className="text-lg font-semibold">All Products</h2>
          <p className="mt-1 text-sm text-[#111111]/60">
            Product details and current inventory levels.
          </p>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="font-medium">No products found</p>
            <p className="mt-2 text-sm text-[#111111]/60">
              Try another search or clear your filters.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#25BDB8]/15">
            {filteredProducts.map((product) => {
              const inventory = getInventoryStatus(product);

              return (
                <div
                  key={product.id}
                  className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-4">
                    {product.image_path ? (
                      <img
                        src={product.image_path}
                        alt={product.name}
                        className="h-16 w-16 shrink-0 rounded-xl bg-[#F7F4EC] object-contain"
                      />
                    ) : (
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-[#F7F4EC] text-xs text-[#111111]/40">
                        No image
                      </div>
                    )}

                    <div className="min-w-0">
                      <h3 className="truncate font-semibold">
                        {product.name}
                      </h3>

                      <p className="mt-1 text-sm text-[#111111]/60">
                        {product.price} {product.currency}
                      </p>

                      <div className="mt-2 flex flex-wrap gap-2">
                        <span
                          className={`rounded-full px-3 py-1 text-xs ${
                            product.status === "published"
                              ? "bg-[#25BDB8]/15 text-[#111111]"
                              : "bg-[#F7F4EC] text-[#111111]/75"
                          }`}
                        >
                          {product.status}
                        </span>

                        {product.is_featured && (
                          <span className="rounded-full bg-[#F7F4EC] px-3 py-1 text-xs text-[#111111]/75">
                            Featured
                          </span>
                        )}

                        {product.is_new && (
                          <span className="rounded-full bg-[#25F4EE]/20 px-3 py-1 text-xs text-[#111111]">
                            New
                          </span>
                        )}
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${inventory.className}`}
                        >
                          {inventory.label}
                        </span>

                        {product.track_inventory && (
                          <span className="text-xs text-[#111111]/75">
                            {product.stock_quantity} units available
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <Link
                    href={`/admin/products/${product.id}/edit`}
                    className="inline-flex w-fit shrink-0 items-center justify-center rounded-xl border border-[#25BDB8]/25 px-5 py-2.5 text-sm font-medium transition hover:border-[#25BDB8] hover:bg-[#25BDB8]/5"
                  >
                    Edit Product
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
