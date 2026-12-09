import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import OrdersListClient from "./orders-list-client";

export const instant = false;

async function OrdersContent() {
  await connection();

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
            className="text-sm font-medium text-[#25BDB8] transition hover:text-[#25BDB8]"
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

        <section className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="flex min-h-[76px] items-center justify-between rounded-xl border border-[#25BDB8]/20 border-l-[3px] border-l-[#25BDB8] bg-white px-4 py-3 shadow-sm">
            <p className="text-xs font-semibold text-gray-500 sm:text-sm">
              All Orders
            </p>
            <h2 className="text-2xl font-extrabold tabular-nums text-[#25BDB8]">
              {allOrders}
            </h2>
          </div>

          <div className="flex min-h-[76px] items-center justify-between rounded-xl border border-orange-200 border-l-[3px] border-l-[#25F4EE] bg-orange-50 px-4 py-3 shadow-sm">
            <p className="text-xs font-semibold text-red-600 sm:text-sm">
              Pending
            </p>
            <h2 className="text-2xl font-extrabold tabular-nums text-red-600">
              {pendingOrders}
            </h2>
          </div>

          <div className="flex min-h-[76px] items-center justify-between rounded-xl border border-[#25BDB8]/20 border-l-[3px] border-l-[#25BDB8] bg-white px-4 py-3 shadow-sm">
            <p className="text-xs font-semibold text-gray-500 sm:text-sm">
              Completed
            </p>
            <h2 className="text-2xl font-extrabold tabular-nums text-[#25BDB8]">
              {completedOrders}
            </h2>
          </div>
        </section>

        <section className="mt-8 rounded-2xl border border-[#25BDB8]/20 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">
                Recent Orders
              </h2>
              <p className="mt-1 text-xs text-gray-400">
                Latest customer purchases and payment information.
              </p>
            </div>

            <span className="rounded-full bg-[#25F4EE]/20 px-3 py-1 text-xs font-semibold text-[#111111]">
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

export default function OrdersPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#F7F4EC] p-8 text-[#111111]">
          <p className="text-sm text-gray-500">Loading orders...</p>
        </main>
      }
    >
      <OrdersContent />
    </Suspense>
  );
}
