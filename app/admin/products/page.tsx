import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import ProductsManager from "./products-manager";

async function ProductsContent() {
  await connection();

  const supabase = await createSupabaseServerClient();

  const { data: products, error } = await supabase
    .from("products")
    .select(
      "id, name, slug, price, currency, status, is_featured, is_new, image_path, category_id, track_inventory, stock_quantity, low_stock_threshold"
    )
    .order("created_at", { ascending: false });

  const { data: categories } = await supabase
    .from("categories")
    .select("id, name")
    .order("name", { ascending: true });

  if (error) {
    return (
      <div className="rounded-2xl border border-[#25BDB8]/20 bg-white p-6 text-sm text-[#111111]">
        Unable to load products: {error.message}
      </div>
    );
  }

  return (
    <ProductsManager
      products={products ?? []}
      categories={categories ?? []}
    />
  );
}

export default function ProductsPage() {
  return (
    <main className="min-h-screen bg-[#F7F4EC] px-6 py-10 text-[#111111]">
      <div className="mx-auto max-w-7xl">
        <Link
          href="/admin"
          className="text-sm font-semibold text-[#25BDB8] transition hover:text-[#111111]"
        >
          ← Back to Dashboard
        </Link>

        <header className="mt-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[#25BDB8]">
              Inventory Management
            </p>

            <h1 className="mt-2 text-3xl font-semibold">
              Products
            </h1>

            <p className="mt-2 text-sm text-[#111111]/65">
              Manage your store inventory.
            </p>
          </div>

          <Link
            href="/admin/products/new"
            className="rounded-xl bg-[#25BDB8] px-5 py-3 text-sm font-semibold text-[#111111] transition hover:bg-[#25F4EE]"
          >
            + Add Product
          </Link>
        </header>

        <Suspense
          fallback={
            <div className="mt-8 rounded-2xl border border-[#25BDB8]/20 bg-white p-6 text-sm text-[#111111]/65">
              Loading products...
            </div>
          }
        >
          <ProductsContent />
        </Suspense>
      </div>
    </main>
  );
}
