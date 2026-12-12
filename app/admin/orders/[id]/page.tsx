import StatusUpdater from "./status-updater";
import PaymentVerifier from "./payment-verifier";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";

function paymentMethodLabel(method: string | null) {
  switch (method) {
    case "bank_transfer":
      return "Ecobank Bank Transfer";
    case "mtn_mobile_money":
      return "MTN Mobile Money";
    case "cash_on_delivery":
      return "Cash on Delivery";
    default:
      return "Not recorded";
  }
}

async function OrderDetailsContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();

  const { id } = await params;
  const supabase = await createSupabaseServerClient();

  const { data: order, error } = await supabase
    .from("orders")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    return (
      <main className="min-h-screen bg-[#F7F4EC] p-6">
        <p className="text-red-600">Unable to load this order.</p>
        <Link
          href="/admin/orders"
          className="mt-4 inline-block text-[#25BDB8] underline"
        >
          Back to Orders
        </Link>
      </main>
    );
  }

  if (!order) notFound();

  const { data: items, error: itemsError } = await supabase
    .from("order_items")
    .select("*")
    .eq("order_id", id);

  const { data: history, error: historyError } = await supabase
    .from("order_status_history")
    .select("*")
    .eq("order_id", id)
    .order("created_at", { ascending: false });

  const paymentStatus = order.payment_status || "pending";
  const paymentVerified = paymentStatus === "paid";

  return (
    <main className="min-h-screen bg-[#F7F4EC] text-[#111111]">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        <Link
          href="/admin/orders"
          className="text-sm font-semibold text-[#25BDB8] hover:text-[#168E8A]"
        >
          ← Back to Orders
        </Link>

        <header className="mt-6">
          <p className="text-sm font-semibold text-[#25BDB8]">
            Health Focus / Order Details
          </p>

          <h1 className="mt-2 break-all text-2xl font-bold sm:text-3xl">
            {order.order_number}
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Placed {new Date(order.created_at).toLocaleString()}
          </p>
        </header>

        <section className="mt-8 grid gap-6 sm:grid-cols-2">
          <div className="rounded-2xl bg-white p-5 shadow-sm sm:p-6">
            <h2 className="font-bold">Customer Information</h2>

            <p className="mt-4 font-medium">{order.customer_name}</p>

            <p className="mt-2 text-sm text-gray-500">
              {order.customer_phone}
            </p>

            <div className="mt-3 space-y-1 text-sm text-gray-500">
              <p>
                Delivery area:{" "}
                <strong className="font-semibold text-[#111111]">
                  {order.delivery_area === "outside_juba"
                    ? "Outside Juba"
                    : order.delivery_area === "juba"
                      ? "Within Juba"
                      : "Not recorded"}
                </strong>
              </p>
              {order.delivery_location && (
                <p>
                  Town / Location:{" "}
                  <strong className="font-semibold text-[#111111]">
                    {order.delivery_location}
                  </strong>
                </p>
              )}
              <p>
                Address:{" "}
                <strong className="font-semibold text-[#111111]">
                  {order.delivery_address || "No delivery address provided"}
                </strong>
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm sm:p-6">
            <h2 className="font-bold">Order Status</h2>

            <p className="mt-3 inline-flex rounded-full bg-[#E9FBFA] px-3 py-1 text-sm font-semibold capitalize text-[#168E8A]">
              {order.order_status.replaceAll("_", " ")}
            </p>

            <StatusUpdater
              orderId={order.id}
              currentStatus={order.order_status}
            />
          </div>
        </section>

        <section className="mt-6 rounded-2xl border border-[#25BDB8]/30 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Payment Information</h2>

            <span
              className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${
                paymentVerified
                  ? "bg-[#E9FBFA] text-[#168E8A]"
                  : "bg-amber-50 text-amber-700"
              }`}
            >
              {paymentStatus.replaceAll("_", " ")}
            </span>
          </div>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                Payment Method
              </p>
              <p className="mt-2 font-semibold">
                {paymentMethodLabel(order.payment_method)}
              </p>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                Transaction Reference
              </p>
              <p className="mt-2 break-all font-semibold">
                {order.payment_reference || "No transaction reference"}
              </p>
            </div>
          </div>

          <div className="mt-5 rounded-xl bg-[#E9FBFA] p-4">
            <p className="text-sm font-semibold text-[#168E8A]">
              {paymentVerified
                ? "Payment marked as paid."
                : order.payment_method === "cash_on_delivery"
                  ? "Cash payment is expected upon delivery."
                  : "Payment is awaiting manual verification."}
            </p>

            <p className="mt-1 text-xs leading-5 text-gray-600">
              Verify the payment using your bank or mobile money records
              before marking this order as paid.
            </p>
          </div>

          <PaymentVerifier
            orderId={order.id}
            paymentStatus={paymentStatus}
            paymentMethod={order.payment_method}
          />
        </section>

        <section className="mt-6 rounded-2xl bg-white p-5 shadow-sm sm:p-6">
          <h2 className="font-bold">Order Status History</h2>

          {historyError ? (
            <p className="mt-4 text-sm text-red-600">
              Unable to load status history.
            </p>
          ) : history && history.length > 0 ? (
            <div className="mt-5 space-y-5">
              {history.map((item) => (
                <div key={item.id} className="flex gap-4">
                  <div className="mt-1 h-3 w-3 shrink-0 rounded-full bg-[#25BDB8]" />

                  <div>
                    <p className="font-medium">
                      {item.old_status.replaceAll("_", " ")}
                      {" → "}
                      {item.new_status.replaceAll("_", " ")}
                    </p>

                    <p className="mt-1 text-xs text-gray-500">
                      {new Date(item.created_at).toLocaleString()}
                    </p>

                    <p className="mt-1 text-sm text-gray-500">
                      {item.note || "Status updated."}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-gray-500">
              No status changes recorded yet.
            </p>
          )}
        </section>

        <section className="mt-6 rounded-2xl bg-white p-5 shadow-sm sm:p-6">
          <h2 className="font-bold">Ordered Products</h2>

          {itemsError ? (
            <p className="mt-4 text-sm text-red-600">
              Unable to load order items.
            </p>
          ) : items && items.length > 0 ? (
            <div className="mt-5 space-y-4">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex justify-between gap-4 border-b border-gray-100 pb-4"
                >
                  <div>
                    <p className="font-medium">
                      {item.product_name_snapshot}
                    </p>

                    <p className="mt-1 text-sm text-gray-500">
                      Quantity: {item.quantity}
                    </p>
                  </div>

                  <p className="font-medium">
                    {item.currency} {Number(item.line_total).toFixed(2)}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-gray-500">
              No products found for this order.
            </p>
          )}

          <div className="mt-6 space-y-2 border-t border-gray-100 pt-5 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Subtotal</span>
              <span>
                {order.currency} {Number(order.subtotal).toFixed(2)}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-gray-500">Delivery fee</span>
              <span>
                {order.currency} {Number(order.delivery_fee).toFixed(2)}
              </span>
            </div>

            {order.exchange_rate_used && (
              <div className="flex justify-between gap-4">
                <span className="text-gray-500">Exchange rate at checkout</span>
                <span className="text-right">
                  1 USD = {Number(order.exchange_rate_used).toLocaleString("en-US")} SSP
                </span>
              </div>
            )}

            <div className="flex justify-between pt-3 text-lg font-bold">
              <span>Total</span>
              <span>
                {order.currency} {Number(order.total).toFixed(2)}
              </span>
            </div>
          </div>
        </section>

        <section className="mt-6 rounded-2xl bg-white p-5 shadow-sm sm:p-6">
          <h2 className="font-bold">Customer Note</h2>

          <p className="mt-3 text-sm text-gray-500">
            {order.customer_note || "No customer note."}
          </p>
        </section>
      </div>
    </main>
  );
}

export default function OrderDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#F7F4EC] p-6">
          <p className="text-sm text-gray-500">
            Loading order details...
          </p>
        </main>
      }
    >
      <OrderDetailsContent params={params} />
    </Suspense>
  );
}
