import { NextResponse, connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";

const salesStatuses = [
  "confirmed",
  "preparing",
  "out_for_delivery",
  "ready_for_pickup",
  "completed",
];

function csvCell(value: unknown) {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

function csvResponse(rows: unknown[][], filename: string) {
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");

  return new NextResponse(`\uFEFF${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

function number(value: unknown) {
  const result = Number(value);
  return Number.isFinite(result) ? result : 0;
}

function periodStart(period: string) {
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

async function authorizeAdmin() {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json(
      { error: "Unauthorized." },
      { status: 401 }
    );
  }

  const { data: isAdmin, error: adminError } =
    await supabase.rpc("is_active_admin");

  if (adminError || !isAdmin) {
    return NextResponse.json(
      { error: "You do not have permission to download reports." },
      { status: 403 }
    );
  }

  return null;
}

export async function GET(request: Request) {
  await connection();

  try {
    const denied = await authorizeAdmin();
    if (denied) return denied;

    const url = new URL(request.url);
    const report = url.searchParams.get("report");
    const period = url.searchParams.get("period") ?? "30d";

    if (!["today", "7d", "30d", "all"].includes(period)) {
      return NextResponse.json({ error: "Invalid reporting period." }, { status: 400 });
    }

    if (!["sales", "best_sellers", "inventory", "customers"].includes(report ?? "")) {
      return NextResponse.json({ error: "Invalid report type." }, { status: 400 });
    }

    const start = periodStart(period);

    if (report === "inventory") {
      const [
        { data: products, error: productsError },
        { data: batches, error: batchesError },
      ] = await Promise.all([
        supabaseAdmin
          .from("products")
          .select("id, name, track_inventory, stock_quantity, low_stock_threshold"),
        supabaseAdmin
          .from("product_batches")
          .select("product_id, batch_number, expiry_date, received_date, quantity_received, quantity_remaining, is_legacy"),
      ]);

      if (productsError) throw productsError;
      if (batchesError) throw batchesError;

      const productNames = new Map(
        (products ?? []).map((product) => [product.id, product.name])
      );

      const rows: unknown[][] = [[
        "Product",
        "Inventory Tracked",
        "Current Stock",
        "Low Stock Threshold",
        "Batch Number",
        "Received Date",
        "Expiry Date",
        "Quantity Received",
        "Quantity Remaining",
        "Legacy Batch",
      ]];

      for (const product of products ?? []) {
        const productBatches = (batches ?? []).filter(
          (batch) => batch.product_id === product.id
        );

        if (productBatches.length === 0) {
          rows.push([
            product.name,
            product.track_inventory,
            product.stock_quantity,
            product.low_stock_threshold,
            "",
            "",
            "",
            "",
            "",
            "",
          ]);
          continue;
        }

        for (const batch of productBatches) {
          rows.push([
            productNames.get(batch.product_id) ?? "",
            product.track_inventory,
            product.stock_quantity,
            product.low_stock_threshold,
            batch.batch_number,
            batch.received_date,
            batch.expiry_date,
            batch.quantity_received,
            batch.quantity_remaining,
            batch.is_legacy,
          ]);
        }
      }

      return csvResponse(rows, "health-focus-inventory-expiry.csv");
    }

    let ordersQuery = supabaseAdmin
      .from("orders")
      .select("id, customer_id, customer_phone, total, subtotal, delivery_fee, currency, order_status, payment_status, created_at")
      .order("created_at", { ascending: true });

    if (start) ordersQuery = ordersQuery.gte("created_at", start);

    const { data: orders, error: ordersError } = await ordersQuery;
    if (ordersError) throw ordersError;

    const orderRows = orders ?? [];
    const orderIds = new Set(orderRows.map((order) => order.id));

    if (report === "customers") {
      const customerOrders = new Map<string, number>();

      for (const order of orderRows) {
        if (order.order_status === "cancelled") continue;

        const phone = order.customer_phone?.replace(/\D/g, "") ?? "";
        const key = phone
          ? `phone:${phone}`
          : order.customer_id
            ? `customer:${order.customer_id}`
            : null;

        if (key) customerOrders.set(key, (customerOrders.get(key) ?? 0) + 1);
      }

      const returning = [...customerOrders.values()].filter((count) => count > 1).length;

      return csvResponse([
        ["Metric", "Value", "Period"],
        ["Customers with non-cancelled orders", customerOrders.size, period],
        ["Returning customers", returning, period],
        ["Customers with one order", customerOrders.size - returning, period],
        ["Non-cancelled orders", orderRows.filter((order) => order.order_status !== "cancelled").length, period],
      ], "health-focus-customer-summary.csv");
    }

    const { data: items, error: itemsError } = await supabaseAdmin
      .from("order_items")
      .select("order_id, product_id, product_name_snapshot, quantity, line_total, currency");

    if (itemsError) throw itemsError;

    const relevantItems = (items ?? []).filter((item) => orderIds.has(item.order_id));

    if (report === "best_sellers") {
      const quantities = new Map<string, { name: string; currency: string; quantity: number }>();
      const eligibleOrders = new Set(
        orderRows
          .filter((order) => salesStatuses.includes(order.order_status))
          .map((order) => order.id)
      );

      for (const item of relevantItems) {
        if (!eligibleOrders.has(item.order_id)) continue;

        const currency = item.currency ?? "Unknown";
        const key = `${item.product_id ?? item.product_name_snapshot}:${currency}`;
        const current = quantities.get(key) ?? {
          name: item.product_name_snapshot,
          currency,
          quantity: 0,
        };

        current.quantity += number(item.quantity);
        quantities.set(key, current);
      }

      const rows: unknown[][] = [["Product", "Currency", "Units Sold"]];

      for (const item of [...quantities.values()].sort((a, b) => b.quantity - a.quantity)) {
        rows.push([item.name, item.currency, item.quantity]);
      }

      return csvResponse(rows, `health-focus-best-sellers-${period}.csv`);
    }

    const dailySales = new Map<string, {
      currency: string;
      orders: number;
      paidTotal: number;
      outstandingTotal: number;
      productSales: number;
      deliveryFees: number;
    }>();

    const eligibleOrderIds = new Set(
      orderRows
        .filter((order) => salesStatuses.includes(order.order_status))
        .map((order) => order.id)
    );

    const productSalesByOrder = new Map<string, number>();
    for (const item of relevantItems) {
      if (!eligibleOrderIds.has(item.order_id)) continue;
      productSalesByOrder.set(
        item.order_id,
        (productSalesByOrder.get(item.order_id) ?? 0) + number(item.line_total)
      );
    }

    for (const order of orderRows) {
      if (order.order_status === "cancelled") continue;

      const currency = order.currency ?? "Unknown";
      const date = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Juba",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(order.created_at));
      const key = `${date}:${currency}`;

      const current = dailySales.get(key) ?? {
        currency,
        orders: 0,
        paidTotal: 0,
        outstandingTotal: 0,
        productSales: 0,
        deliveryFees: 0,
      };

      current.orders += 1;

      if (order.payment_status === "paid") {
        current.paidTotal += number(order.total);
      } else if (order.payment_status === "pending") {
        current.outstandingTotal += number(order.total);
      }

      if (eligibleOrderIds.has(order.id)) {
        current.productSales += productSalesByOrder.get(order.id) ?? 0;
        current.deliveryFees += number(order.delivery_fee);
      }

      dailySales.set(key, current);
    }

    const rows: unknown[][] = [[
      "Date (Juba)",
      "Currency",
      "Non-cancelled Orders",
      "Paid Order Total",
      "Outstanding Order Total",
      "Confirmed Product Sales",
      "Delivery Fees",
    ]];

    for (const [key, values] of [...dailySales.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      rows.push([
        key.split(":")[0],
        values.currency,
        values.orders,
        values.paidTotal.toFixed(2),
        values.outstandingTotal.toFixed(2),
        values.productSales.toFixed(2),
        values.deliveryFees.toFixed(2),
      ]);
    }

    return csvResponse(rows, `health-focus-sales-${period}.csv`);
  } catch (error) {
    console.error("[ANALYTICS EXPORT]", error);
    return NextResponse.json(
      {
        error: "Unable to generate this report.",
        ...(process.env.NODE_ENV === "development"
          ? {
              details:
                error instanceof Error
                  ? error.message
                  : JSON.stringify(error),
            }
          : {}),
      },
      { status: 500 }
    );
  }
}
