import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import OrdersListClient from "./orders-list-client";

export const instant = false;

export default async function OrdersPage() {
  const supabase = await createSupabaseServerClient();

  const { data: orders, error } = await supabase
    .from("orders")
    .select(
      "id, order_number, customer_name, customer_phone, total, currency, order_status, payment_status, payment_method, created_at"
    )
    .order("created_at", { ascending: false });

  const allOrders = orders?.length ?? 0;

  const pendingOrders =
    orders?.filter(
      (order) => order.order_status === "pending_confirmation"
    ).length ?? 0;

  const completedOrders =
    orders?.filter(
      (order) => order.order_status === "completed"
    ).length ?? 0;

  return (
    <main className="min-h-screen bg-[#F7F4EC] text-[#111111]">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <header>
          <Link
            href="/admin"
            className="text-sm font-medium text-[#159F9A] transition hover:text-[#087F79]"
          >
            ← Dashboard
          </Link>

          <div className="mt-5">
            <h1 className="text-3xl font-bold tracking-tight">
              Orders
            </h1>

            <p className="mt-2 text-sm text-gray-500">
              Manage and track customer orders and payments.
            </p>
          </div>
        </header>

        <section className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#25BDB8]/20 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-gray-500">
              All Orders
            </p>
            <h2 className="mt-3 text-3xl font-bold text-[#159F9A]">
              {allOrders}
            </h2>
          </div>

          <div className="rounded-2xl border border-[#25BDB8]/20 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-gray-500">
              Pending
            </p>
            <h2 className="mt-3 text-3xl font-bold text-orange-500">
              {pendingOrders}
            </h2>
          </div>

          <div className="rounded-2xl border border-[#25BDB8]/20 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-gray-500">
              Completed
            </p>
            <h2 className="mt-3 text-3xl font-bold text-[#159F9A]">
              {completedOrders}
            </h2>
          </div>
        </section>

        <section className="mt-8 rounded-2xl border border-[#25BDB8]/20 bg-white p-5 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">
                Recent Orders
              </h2>
              <p className="mt-1 text-xs text-gray-400">
                Latest customer purchases and payment information.
              </p>
            </div>

            <span className="rounded-full bg-[#25F4EE]/20 px-3 py-1 text-xs font-semibold text-[#087F79]">
              {allOrders} orders
            </span>
          </div>

          <OrdersListClient
            orders={orders ?? []}
            error={error?.message ?? null}
          />
        </section>
      </div>
    </main>
  );
}
