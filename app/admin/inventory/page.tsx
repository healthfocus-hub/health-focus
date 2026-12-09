import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import InventoryQuickActions from "./inventory-quick-actions";

type Product = {
  id: string;
  name: string;
  track_inventory: boolean;
  stock_quantity: number;
  low_stock_threshold: number;
};

type Movement = {
  id: string;
  product_id: string;
  movement_type: string;
  quantity_change: number;
  reason: string | null;
  stock_before: number | null;
  stock_after: number | null;
  created_at: string;
};

const movementLabels: Record<string, string> = {
  opening: "Opening stock",
  restock: "Stock received",
  adjustment: "Manual adjustment",
  reservation: "Stock reserved",
  release: "Stock released",
  sale: "Sale",
  return: "Stock returned",
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function SummaryCard({
  label,
  value,
  description,
  accent,
}: {
  label: string;
  value: string;
  description: string;
  accent: "turquoise" | "cyan";
}) {
  const accentClass =
    accent === "turquoise" ? "border-l-[#25BDB8]" : "border-l-[#25F4EE]";

  return (
    <div
      className={`min-h-[88px] rounded-2xl border border-gray-100 border-l-4 ${accentClass} bg-[#E9FAF8] px-3 py-3 shadow-sm sm:px-4`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-gray-500 sm:text-sm">
          {label}
        </p>
        <p className="shrink-0 text-xl font-extrabold tracking-tight text-[#111111] tabular-nums sm:text-2xl">
          {value}
        </p>
      </div>
      <p className="mt-1 text-[11px] leading-4 text-gray-400">
        {description}
      </p>
    </div>
  );
}

async function InventoryReportContent() {
  await connection();

  const supabase = await createSupabaseServerClient();

  const [
    { data: products, error: productsError },
    { data: movements, error: movementsError },
    { count: movementCount, error: countError },
  ] = await Promise.all([
    supabase
      .from("products")
      .select(
        "id, name, track_inventory, stock_quantity, low_stock_threshold"
      )
      .eq("track_inventory", true)
      .order("name", { ascending: true }),

    supabase
      .from("inventory_movements")
      .select(
        "id, product_id, movement_type, quantity_change, reason, stock_before, stock_after, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(10),

    supabase
      .from("inventory_movements")
      .select("id", { count: "exact", head: true }),
  ]);

  if (productsError || movementsError || countError) {
    return (
      <div className="rounded-2xl border border-red-100 bg-white p-6 text-sm text-red-600">
        Unable to load inventory reports. Please refresh the page.
      </div>
    );
  }

  const trackedProducts = (products ?? []) as Product[];
  const recentMovements = (movements ?? []) as Movement[];

  const totalUnits = trackedProducts.reduce(
    (total, product) => total + Number(product.stock_quantity || 0),
    0
  );

  const outOfStock = trackedProducts.filter(
    (product) => Number(product.stock_quantity) <= 0
  );

  const lowStock = trackedProducts.filter(
    (product) =>
      Number(product.stock_quantity) > 0 &&
      Number(product.stock_quantity) <=
        Number(product.low_stock_threshold)
  );

  const healthyStock = trackedProducts.filter(
    (product) =>
      Number(product.stock_quantity) >
      Number(product.low_stock_threshold)
  );

  const maxStock = Math.max(
    1,
    ...trackedProducts.map((product) => Number(product.stock_quantity || 0))
  );

  const topProducts = [...trackedProducts]
    .sort(
      (a, b) =>
        Number(b.stock_quantity) - Number(a.stock_quantity)
    )
    .slice(0, 8);

  const totalProducts = trackedProducts.length || 1;
  const healthyPercent = (healthyStock.length / totalProducts) * 100;
  const lowPercent = (lowStock.length / totalProducts) * 100;
  const outPercent = (outOfStock.length / totalProducts) * 100;

  const productNames = new Map(
    trackedProducts.map((product) => [product.id, product.name])
  );

  const donutStyle = {
    background: `conic-gradient(
      #25BDB8 0% ${healthyPercent}%,
      #F59E0B ${healthyPercent}% ${healthyPercent + lowPercent}%,
      #EF4444 ${healthyPercent + lowPercent}% 100%
    )`,
  };

  return (
    <>
      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <SummaryCard
          label="Total Units in Stock"
          accent="turquoise"
          value={totalUnits.toLocaleString()}
          description={`${trackedProducts.length} products with inventory tracking`}
        />
        <SummaryCard
          label="Low Stock"
          accent="cyan"
          value={lowStock.length.toString()}
          description="Products at or below their low-stock threshold"
        />
        <SummaryCard
          label="Out of Stock"
          accent="turquoise"
          value={outOfStock.length.toString()}
          description="Products with zero available stock"
        />
        <SummaryCard
          label="Total Movements"
          accent="cyan"
          value={(movementCount ?? 0).toLocaleString()}
          description="Recorded inventory movements"
        />
      </section>

      <section className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6 xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Stock Levels by Product</h2>
              <p className="mt-1 text-sm text-gray-400">
                Products with the highest available stock
              </p>
            </div>
            <Link
              href="/admin/products"
              className="text-sm font-medium text-[#25BDB8] hover:underline"
            >
              View products →
            </Link>
          </div>

          {topProducts.length === 0 ? (
            <p className="py-12 text-center text-sm text-gray-400">
              No products currently have inventory tracking enabled.
            </p>
          ) : (
            <div className="mt-7 space-y-6">
              {topProducts.map((product) => {
                const quantity = Number(product.stock_quantity || 0);
                const width = (quantity / maxStock) * 100;

                return (
                  <div key={product.id}>
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <span className="truncate text-sm font-medium text-[#111111]">
                        {product.name}
                      </span>
                      <span className="shrink-0 text-sm font-semibold tabular-nums">
                        {quantity.toLocaleString()} units
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-gray-100">
                      <div
                        className="h-full rounded-full bg-[#25BDB8]"
                        style={{ width: `${width}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold">Stock Status</h2>
          <p className="mt-1 text-sm text-gray-400">
            Inventory health overview
          </p>

          <div className="mt-7 flex justify-center">
            <div
              className="relative flex h-44 w-44 items-center justify-center rounded-full"
              style={donutStyle}
            >
              <div className="flex h-28 w-28 flex-col items-center justify-center rounded-full bg-white">
                <span className="text-3xl font-semibold">
                  {trackedProducts.length}
                </span>
                <span className="text-xs text-gray-400">Products</span>
              </div>
            </div>
          </div>

          <div className="mt-7 space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 text-gray-600">
                <span className="h-3 w-3 rounded-sm bg-[#25BDB8]" />
                Healthy stock
              </span>
              <strong>{healthyStock.length}</strong>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 text-gray-600">
                <span className="h-3 w-3 rounded-sm bg-amber-500" />
                Low stock
              </span>
              <strong>{lowStock.length}</strong>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 text-gray-600">
                <span className="h-3 w-3 rounded-sm bg-red-500" />
                Out of stock
              </span>
              <strong>{outOfStock.length}</strong>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-6 overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-5 sm:p-6">
          <div>
            <h2 className="text-lg font-semibold">Recent Inventory Movements</h2>
            <p className="mt-1 text-sm text-gray-400">
              The latest stock activity recorded in your store
            </p>
          </div>
          <Link
            href="/admin/products"
            className="text-sm font-medium text-[#25BDB8] hover:underline"
          >
            Manage products →
          </Link>
        </div>

        {recentMovements.length === 0 ? (
          <p className="p-8 text-center text-sm text-gray-400">
            No inventory movements have been recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-[#F7F4EC] text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-6 py-4 font-medium">Product</th>
                  <th className="px-6 py-4 font-medium">Movement</th>
                  <th className="px-6 py-4 font-medium">Quantity</th>
                  <th className="px-6 py-4 font-medium">Stock After</th>
                  <th className="px-6 py-4 font-medium">Date</th>
                  <th className="px-6 py-4 font-medium">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {recentMovements.map((movement) => {
                  const quantity = Number(movement.quantity_change);
                  const productName =
                    productNames.get(movement.product_id) ?? "Product";

                  return (
                    <tr key={movement.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 font-medium text-[#111111]">
                        {productName}
                      </td>
                      <td className="px-6 py-4 text-gray-600">
                        {movementLabels[movement.movement_type] ??
                          movement.movement_type}
                      </td>
                      <td
                        className={`px-6 py-4 font-semibold tabular-nums ${
                          quantity > 0 ? "text-[#25BDB8]" : "text-red-600"
                        }`}
                      >
                        {quantity > 0 ? "+" : ""}
                        {quantity}
                      </td>
                      <td className="px-6 py-4 tabular-nums text-gray-600">
                        {movement.stock_after ?? "—"}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-gray-500">
                        {formatDate(movement.created_at)}
                      </td>
                      <td className="max-w-xs truncate px-6 py-4 text-gray-500">
                        {movement.reason || "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <InventoryQuickActions
          products={trackedProducts.map((product) => ({
            id: product.id,
            name: product.name,
            stock_quantity: Number(product.stock_quantity || 0),
          }))}
        />
    </>
  );
}

export default function InventoryReportPage() {
  return (
    <main className="min-h-screen bg-[#F7F4EC] px-4 py-7 text-[#111111] sm:px-6 sm:py-10">
      <div className="mx-auto max-w-7xl">
        <Link
          href="/admin"
          className="text-sm font-semibold text-[#25BDB8] transition hover:text-[#111111]"
        >
          ← Back to Dashboard
        </Link>

        <header className="mt-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[#25BDB8]">
              Health Focus · Inventory
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
              Inventory Reports
            </h1>
            <p className="mt-2 text-sm text-gray-500">
              Monitor stock levels and review inventory activity.
            </p>
          </div>

          <Link
            href="/admin/products"
            className="rounded-xl bg-[#111111] px-5 py-3 text-sm font-medium text-white transition hover:bg-gray-800"
          >
            Manage Products
          </Link>
        </header>

        <div className="mt-8">
          <Suspense
            fallback={
              <div className="rounded-2xl bg-white p-6 text-sm text-gray-500">
                Loading inventory reports...
              </div>
            }
          >
            <InventoryReportContent />
          </Suspense>
        </div>

        <footer className="mt-10 border-t border-gray-200 pt-6">
          <p className="text-xs text-gray-400">
            Health Focus · Your health. Our focus.
          </p>
        </footer>
      </div>
    </main>
  );
}
