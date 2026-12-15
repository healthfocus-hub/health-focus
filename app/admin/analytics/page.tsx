import Link from "next/link";
import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";

export const instant = false;

type Period = "today" | "7d" | "30d" | "all";
type Order = {
  id: string;
  customer_id: string | null;
  customer_phone: string | null;
  total: number | string;
  subtotal: number | string;
  delivery_fee: number | string;
  currency: string | null;
  order_status: string;
  payment_status: string;
  created_at: string;
};

type OrderItem = {
  order_id: string;
  product_id: string | null;
  product_name_snapshot: string;
  quantity: number;
  line_total: number | string;
  currency: string | null;
};

type Event = {
  visitor_id: string;
  event_type: string;
  product_id: string | null;
};

type Product = {
  id: string;
  name: string;
  track_inventory: boolean;
  stock_quantity: number;
  low_stock_threshold: number;
};

function periodStart(period: Period) {
  if (period === "all") return null;

  const now = new Date();
  const jubaNow = new Date(now.getTime() + 2 * 60 * 60 * 1000);
  const start = new Date(
    Date.UTC(
      jubaNow.getUTCFullYear(),
      jubaNow.getUTCMonth(),
      jubaNow.getUTCDate()
    )
  );

  if (period === "7d") start.setUTCDate(start.getUTCDate() - 6);
  if (period === "30d") start.setUTCDate(start.getUTCDate() - 29);

  return new Date(start.getTime() - 2 * 60 * 60 * 1000).toISOString();
}

function money(value: number, currency: string) {
  return `${currency} ${value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function Metric({
  label,
  value,
  detail,
}: {
  label: string;
  value: string | number;
  detail?: string;
}) {
  return (
    <div className="flex min-h-[88px] flex-col justify-between rounded-xl border border-[#25BDB8]/20 bg-white px-4 py-3 shadow-sm">
      <p className="text-xs font-semibold text-gray-500 sm:text-sm">{label}</p>
      <div>
        <p className="text-2xl font-bold tabular-nums text-[#111111]">
          {value}
        </p>
        {detail && <p className="mt-1 text-xs text-gray-400">{detail}</p>}
      </div>
    </div>
  );
}

function CurrencyPanel({
  currency,
  orders,
}: {
  currency: string;
  orders: Order[];
}) {
  const nonCancelled = orders.filter(
    (order) => order.order_status !== "cancelled"
  );
  const paid = nonCancelled.filter((order) => order.payment_status === "paid");
  const outstanding = nonCancelled.filter(
    (order) => order.payment_status === "pending"
  );

  const paidRevenue = paid.reduce((sum, order) => sum + Number(order.total || 0), 0);
  const outstandingAmount = outstanding.reduce(
    (sum, order) => sum + Number(order.total || 0),
    0
  );
  const productSales = nonCancelled.reduce(
    (sum, order) => sum + Number(order.subtotal || 0),
    0
  );
  const deliveryRevenue = nonCancelled.reduce(
    (sum, order) => sum + Number(order.delivery_fee || 0),
    0
  );
  const orderValue = nonCancelled.reduce(
    (sum, order) => sum + Number(order.total || 0),
    0
  );

  return (
    <section className="rounded-2xl border border-[#25BDB8]/20 bg-white p-5 shadow-sm sm:p-6">
      <h2 className="text-lg font-bold">{currency} Performance</h2>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Metric label="Paid Revenue" value={money(paidRevenue, currency)} />
        <Metric
          label="Outstanding Payments"
          value={money(outstandingAmount, currency)}
          detail={`${outstanding.length} unpaid orders`}
        />
        <Metric
          label="Product Sales"
          value={money(productSales, currency)}
        />
        <Metric
          label="Delivery Fees"
          value={money(deliveryRevenue, currency)}
        />
        <Metric
          label="Average Order Value"
          value={money(
            nonCancelled.length ? orderValue / nonCancelled.length : 0,
            currency
          )}
        />
        <Metric label="Non-cancelled Orders" value={nonCancelled.length} />
      </div>
    </section>
  );
}

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>;
}) {
  await connection();

  const params = await searchParams;
  const allowedPeriods: Period[] = ["today", "7d", "30d", "all"];
  const period: Period = allowedPeriods.includes(params.period as Period)
    ? (params.period as Period)
    : "30d";

  const start = periodStart(period);
  const supabase = await createSupabaseServerClient();

  let ordersQuery = supabase
    .from("orders")
    .select(
      "id, customer_id, customer_phone, total, subtotal, delivery_fee, currency, order_status, payment_status, created_at"
    )
    .order("created_at", { ascending: false });

  let eventsQuery = supabaseAdmin
    .from("store_analytics_events")
    .select("visitor_id, event_type, product_id");

  if (start) {
    ordersQuery = ordersQuery.gte("created_at", start);
    eventsQuery = eventsQuery.gte("created_at", start);
  }

  const [
    { data: orderData, error: ordersError },
    { data: itemData, error: itemsError },
    { data: eventData, error: eventsError },
    { data: productData, error: productsError },
  ] = await Promise.all([
    ordersQuery,
    supabase
      .from("order_items")
      .select(
        "order_id, product_id, product_name_snapshot, quantity, line_total, currency"
      ),
    eventsQuery,
    supabase
      .from("products")
      .select("id, name, track_inventory, stock_quantity, low_stock_threshold"),
  ]);

  const orders = (orderData ?? []) as Order[];
  const allItems = (itemData ?? []) as OrderItem[];
  const events = (eventData ?? []) as Event[];
  const products = (productData ?? []) as Product[];

  const orderIds = new Set(orders.map((order) => order.id));
  const items = allItems.filter((item) => orderIds.has(item.order_id));

  const activeOrders = orders.filter(
    (order) => order.order_status !== "cancelled"
  );
  const cancelledOrders = orders.filter(
    (order) => order.order_status === "cancelled"
  );
  const completedOrders = activeOrders.filter(
    (order) => order.order_status === "completed"
  );

  const currencyOrders = (currency: string) =>
    orders.filter((order) => (order.currency || "USD").toUpperCase() === currency);

  const bestSellers = new Map<
    string,
    { name: string; quantity: number; revenue: Map<string, number> }
  >();

  const salesEligibleStatuses = new Set([
    "confirmed",
    "preparing",
    "out_for_delivery",
    "ready_for_pickup",
    "completed",
  ]);

  const ordersById = new Map(orders.map((order) => [order.id, order]));

  for (const item of items) {
    const order = ordersById.get(item.order_id);
    if (!order || !salesEligibleStatuses.has(order.order_status)) continue;

    const key = item.product_id || item.product_name_snapshot;
    const current = bestSellers.get(key) ?? {
      name: item.product_name_snapshot,
      quantity: 0,
      revenue: new Map<string, number>(),
    };

    const currency = (item.currency || order.currency || "USD").toUpperCase();
    current.quantity += Number(item.quantity || 0);
    current.revenue.set(
      currency,
      (current.revenue.get(currency) ?? 0) + Number(item.line_total || 0)
    );
    bestSellers.set(key, current);
  }

  const rankedProducts = [...bestSellers.values()]
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 8);

  const customerOrders = new Map<string, number>();
  for (const order of activeOrders) {
    const phone = order.customer_phone?.replace(/\D/g, "") ?? "";
    const customerKey = phone
      ? `phone:${phone}`
      : order.customer_id
        ? `customer:${order.customer_id}`
        : null;

    if (!customerKey) continue;

    customerOrders.set(
      customerKey,
      (customerOrders.get(customerKey) ?? 0) + 1
    );
  }

  const returningCustomers = [...customerOrders.values()].filter(
    (count) => count > 1
  ).length;

  const trackedProducts = products.filter((product) => product.track_inventory);
  const outOfStock = trackedProducts.filter(
    (product) => Number(product.stock_quantity) <= 0
  );
  const lowStock = trackedProducts.filter(
    (product) =>
      Number(product.stock_quantity) > 0 &&
      Number(product.stock_quantity) <= Number(product.low_stock_threshold)
  );

  const uniqueVisitors = new Set(events.map((event) => event.visitor_id)).size;
  const pageViews = events.filter((event) => event.event_type === "page_view").length;
  const productViews = events.filter(
    (event) => event.event_type === "product_view"
  ).length;

  const productViewCounts = new Map<string, number>();
  for (const event of events) {
    if (event.event_type !== "product_view" || !event.product_id) continue;
    productViewCounts.set(
      event.product_id,
      (productViewCounts.get(event.product_id) ?? 0) + 1
    );
  }

  const mostViewed = products
    .map((product) => ({
      name: product.name,
      views: productViewCounts.get(product.id) ?? 0,
    }))
    .filter((product) => product.views > 0)
    .sort((a, b) => b.views - a.views)
    .slice(0, 8);

  const periodLabels: Record<Period, string> = {
    today: "Today",
    "7d": "Last 7 days",
    "30d": "Last 30 days",
    all: "Lifetime",
  };

  const errors = [
    ordersError && "orders",
    itemsError && "order items",
    eventsError && "visitor analytics",
    productsError && "products",
  ].filter(Boolean);

  return (
    <main className="min-h-screen bg-[#F7F4EC] text-[#111111]">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <header>
          <Link
            href="/admin"
            className="text-sm font-semibold text-[#25BDB8] transition hover:text-[#111111]"
          >
            ← Dashboard
          </Link>
          <h1 className="mt-4 text-3xl font-semibold">Business Analytics</h1>
          <p className="mt-2 text-sm text-[#111111]/60">
            Private reports on sales, customers, visitors and inventory.
          </p>
        </header>

        <nav className="mt-6 flex flex-wrap gap-2" aria-label="Reporting period">
          {allowedPeriods.map((option) => (
            <Link
              key={option}
              href={`/admin/analytics?period=${option}`}
              className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                period === option
                  ? "border-[#25BDB8] bg-[#25BDB8] text-white"
                  : "border-[#25BDB8]/30 bg-white text-[#111111] hover:border-[#25BDB8]"
              }`}
            >
              {periodLabels[option]}
            </Link>
          ))}
        </nav>

        <p className="mt-3 text-xs text-gray-500">
          Reporting period: {periodLabels[period]}. Currency totals are never combined.
        </p>

        <section className="mt-5 rounded-2xl border border-[#25BDB8]/20 bg-white p-4">
          <h2 className="text-sm font-bold">Download Reports</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {[
              { report: "sales", label: "Sales by Date & Currency" },
              { report: "best_sellers", label: "Best-Selling Products" },
              { report: "inventory", label: "Inventory & Expiry" },
              { report: "customers", label: "Customer Summary" },
            ].map((item) => (
              <a
                key={item.report}
                href={`/api/admin/analytics/export?report=${item.report}&period=${period}`}
                className="rounded-full border border-[#25BDB8]/40 px-4 py-2 text-sm font-semibold text-[#111111] transition hover:border-[#25BDB8] hover:bg-[#25BDB8]/10"
              >
                {item.label} ↓
              </a>
            ))}
          </div>
        </section>

        {errors.length > 0 && (
          <p className="mt-5 rounded-xl border border-red-200 bg-white p-4 text-sm text-red-700">
            Some reports could not be loaded: {errors.join(", ")}. Check the server logs.
          </p>
        )}

        <section className="mt-7">
          <h2 className="mb-3 text-lg font-bold">Sales Performance</h2>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <CurrencyPanel currency="USD" orders={currencyOrders("USD")} />
            <CurrencyPanel currency="SSP" orders={currencyOrders("SSP")} />
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Metric label="All Orders" value={orders.length} />
            <Metric label="Completed Orders" value={completedOrders.length} />
            <Metric label="Cancelled Orders" value={cancelledOrders.length} />
          </div>
        </section>

        <section className="mt-8">
          <h2 className="mb-3 text-lg font-bold">Customer Insights</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Metric
              label="Customers With Orders"
              value={customerOrders.size}
              detail="Customers with at least one non-cancelled order"
            />
            <Metric
              label="Returning Customers"
              value={returningCustomers}
              detail="More than one non-cancelled order in this period"
            />
          </div>
        </section>

        <section className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#25BDB8]/20 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold">Best-Selling Products</h2>
            <p className="mt-1 text-xs text-gray-500">
              Ranked by units sold in the selected period.
            </p>
            {rankedProducts.length ? (
              <ol className="mt-4 divide-y divide-gray-100">
                {rankedProducts.map((product, index) => (
                  <li
                    key={`${product.name}-${index}`}
                    className="flex items-center justify-between gap-3 py-3 text-sm"
                  >
                    <span className="min-w-0">
                      <span className="mr-2 text-gray-400">{index + 1}.</span>
                      <span className="font-medium">{product.name}</span>
                    </span>
                    <span className="shrink-0 font-bold tabular-nums">
                      {product.quantity} sold
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-4 text-sm text-gray-500">No product sales in this period.</p>
            )}
          </div>

          <div className="rounded-2xl border border-[#25BDB8]/20 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold">Inventory Insights</h2>
            <p className="mt-1 text-xs text-gray-500">
              Current stock position for products with inventory tracking enabled.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Metric label="Tracked Products" value={trackedProducts.length} />
              <Metric label="Low Stock" value={lowStock.length} />
              <Metric label="Out of Stock" value={outOfStock.length} />
            </div>
            <Link
              href="/admin/inventory"
              className="mt-4 inline-block text-sm font-semibold text-[#159F9A] hover:text-[#111111]"
            >
              Open Inventory →
            </Link>
          </div>
        </section>

        <section className="mt-8">
          <h2 className="mb-3 text-lg font-bold">Store Traffic</h2>
          <p className="mb-3 text-xs text-gray-500">
            Anonymous visitor estimates. These figures are private to the admin dashboard.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Metric label="Unique Visitors" value={uniqueVisitors} />
            <Metric label="Page Views" value={pageViews} />
            <Metric label="Product Views" value={productViews} />
          </div>
        </section>

        <section className="mt-8 rounded-2xl border border-[#25BDB8]/20 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold">Most-Viewed Products</h2>
          <p className="mt-1 text-xs text-gray-500">
            Admin-only product interest report. View counts are not shown to customers.
          </p>
          {mostViewed.length ? (
            <ol className="mt-4 divide-y divide-gray-100">
              {mostViewed.map((product, index) => (
                <li
                  key={product.name}
                  className="flex items-center justify-between gap-3 py-3 text-sm"
                >
                  <span className="font-medium">
                    <span className="mr-2 text-gray-400">{index + 1}.</span>
                    {product.name}
                  </span>
                  <span className="font-bold tabular-nums">{product.views} views</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-4 text-sm text-gray-500">
              No product-view data recorded for this period yet.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
