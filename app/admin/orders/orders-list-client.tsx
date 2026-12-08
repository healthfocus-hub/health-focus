"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

type Order = {
  id: string;
  order_number: string;
  customer_name: string | null;
  customer_phone: string | null;
  total: number;
  currency: string | null;
  order_status: string | null;
  payment_status: string | null;
  payment_method: string | null;
  created_at: string;
};

type Props = {
  orders: Order[];
  error: string | null;
};

const PAGE_SIZES = [10, 20, 50];

function paymentMethodLabel(method: string | null) {
  switch (method) {
    case "bank_transfer":
      return "Ecobank Bank Transfer";
    case "mtn_mobile_money":
      return "MTN Mobile Money";
    case "cash_on_delivery":
      return "Cash on Delivery";
    default:
      return "Not specified";
  }
}

function statusLabel(status: string | null) {
  return (status || "pending").replaceAll("_", " ");
}

export default function OrdersListClient({ orders, error }: Props) {
  const [search, setSearch] = useState("");
  const [orderStatus, setOrderStatus] = useState("all");
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);

  const filteredOrders = useMemo(() => {
    const term = search.trim().toLowerCase();

    return orders.filter((order) => {
      const matchesSearch =
        !term ||
        order.order_number.toLowerCase().includes(term) ||
        (order.customer_name || "").toLowerCase().includes(term) ||
        (order.customer_phone || "").toLowerCase().includes(term);

      const matchesOrderStatus =
        orderStatus === "all" || order.order_status === orderStatus;

      const matchesPaymentStatus =
        paymentStatus === "all" ||
        order.payment_status === paymentStatus;

      return (
        matchesSearch &&
        matchesOrderStatus &&
        matchesPaymentStatus
      );
    });
  }, [orders, search, orderStatus, paymentStatus]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredOrders.length / pageSize)
  );

  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * pageSize;
  const visibleOrders = filteredOrders.slice(
    startIndex,
    startIndex + pageSize
  );

  function clearFilters() {
    setSearch("");
    setOrderStatus("all");
    setPaymentStatus("all");
    setPage(1);
  }

  const hasFilters =
    search.trim() !== "" ||
    orderStatus !== "all" ||
    paymentStatus !== "all";

  return (
    <>
      <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-[1.5fr_1fr_1fr_auto]">
        <div>
          <label
            htmlFor="order-search"
            className="mb-2 block text-xs font-semibold text-gray-600"
          >
            Search orders
          </label>
          <input
            id="order-search"
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Order number, customer or phone..."
            className="h-11 w-full rounded-xl border border-gray-200 bg-[#F7F4EC]/50 px-4 text-sm outline-none transition placeholder:text-gray-400 focus:border-[#25BDB8] focus:ring-2 focus:ring-[#25BDB8]/15"
          />
        </div>

        <div>
          <label
            htmlFor="order-status-filter"
            className="mb-2 block text-xs font-semibold text-gray-600"
          >
            Order status
          </label>
          <select
            id="order-status-filter"
            value={orderStatus}
            onChange={(event) => {
              setOrderStatus(event.target.value);
              setPage(1);
            }}
            className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm outline-none focus:border-[#25BDB8] focus:ring-2 focus:ring-[#25BDB8]/15"
          >
            <option value="all">All order statuses</option>
            <option value="pending_confirmation">Pending confirmation</option>
            <option value="confirmed">Confirmed</option>
            <option value="preparing">Preparing</option>
            <option value="out_for_delivery">Out for delivery</option>
            <option value="ready_for_pickup">Ready for pickup</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="payment-status-filter"
            className="mb-2 block text-xs font-semibold text-gray-600"
          >
            Payment status
          </label>
          <select
            id="payment-status-filter"
            value={paymentStatus}
            onChange={(event) => {
              setPaymentStatus(event.target.value);
              setPage(1);
            }}
            className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm outline-none focus:border-[#25BDB8] focus:ring-2 focus:ring-[#25BDB8]/15"
          >
            <option value="all">All payment statuses</option>
            <option value="pending">Pending</option>
            <option value="awaiting_verification">Awaiting verification</option>
            <option value="paid">Paid</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
            <option value="partially_refunded">Partially refunded</option>
          </select>
        </div>

        <div className="flex items-end">
          <button
            type="button"
            onClick={clearFilters}
            disabled={!hasFilters}
            className="h-11 w-full rounded-xl border border-[#25BDB8]/30 px-4 text-sm font-semibold text-[#087F79] transition hover:bg-[#25F4EE]/10 disabled:cursor-not-allowed disabled:opacity-40 xl:w-auto"
          >
            Clear filters
          </button>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
        <p className="text-sm text-gray-500">
          Showing{" "}
          <span className="font-semibold text-[#111111]">
            {filteredOrders.length === 0 ? 0 : startIndex + 1}
            {"–"}
            {Math.min(startIndex + pageSize, filteredOrders.length)}
          </span>{" "}
          of{" "}
          <span className="font-semibold text-[#111111]">
            {filteredOrders.length}
          </span>{" "}
          matching orders
        </p>

        <label className="flex items-center gap-2 text-xs text-gray-500">
          Rows per page
          <select
            value={pageSize}
            onChange={(event) => {
              setPageSize(Number(event.target.value));
              setPage(1);
            }}
            className="h-9 rounded-lg border border-gray-200 bg-white px-2 text-sm text-gray-700 outline-none focus:border-[#25BDB8]"
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error ? (
        <p className="mt-6 text-sm text-red-600">
          Unable to load orders. Please check database permissions.
        </p>
      ) : visibleOrders.length > 0 ? (
        <div className="mt-5 space-y-4">
          {visibleOrders.map((order) => {
            const isPaid = order.payment_status === "paid";

            return (
              <div
                key={order.id}
                className="rounded-xl border border-gray-100 p-4 transition hover:border-[#25BDB8]/50 hover:shadow-sm sm:p-5"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <Link
                      href={`/admin/orders/${order.id}`}
                      className="font-bold text-[#159F9A] transition hover:text-[#087F79]"
                    >
                      {order.order_number}
                    </Link>

                    <p className="mt-1 text-sm font-medium text-gray-700">
                      {order.customer_name || "Customer"}
                    </p>

                    <p className="mt-1 text-xs text-gray-500">
                      {order.customer_phone || "No phone number"}
                    </p>

                    <p className="mt-2 text-xs text-gray-400">
                      {new Date(order.created_at).toLocaleString("en-GB", { timeZone: "Africa/Juba" })}
                    </p>
                  </div>

                  <div className="sm:text-right">
                    <p className="text-lg font-bold">
                      {order.currency || "USD"}{" "}
                      {Number(order.total).toFixed(2)}
                    </p>

                    <div className="mt-2 flex flex-wrap gap-2 sm:justify-end">
                      <span className="rounded-full bg-[#25F4EE]/20 px-3 py-1 text-xs font-semibold capitalize text-[#087F79]">
                        {statusLabel(order.order_status)}
                      </span>

                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                          isPaid
                            ? "bg-[#25BDB8]/15 text-[#087F79]"
                            : "bg-orange-50 text-orange-700"
                        }`}
                      >
                        {statusLabel(order.payment_status)}
                      </span>
                    </div>

                    <p className="mt-3 text-sm font-medium text-gray-700">
                      {paymentMethodLabel(order.payment_method)}
                    </p>

                    <Link
                      href={`/admin/orders/${order.id}`}
                      className="mt-3 inline-flex items-center text-sm font-semibold text-[#159F9A] hover:text-[#087F79]"
                    >
                      View order →
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex min-h-[220px] flex-col items-center justify-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#25F4EE]/20 text-2xl">
            📦
          </div>

          <h3 className="mt-4 font-semibold">
            {hasFilters ? "No matching orders" : "No orders found"}
          </h3>

          <p className="mt-2 text-sm text-gray-400">
            {hasFilters
              ? "Try changing your search or filters."
              : "Customer orders will appear here."}
          </p>

          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 text-sm font-semibold text-[#159F9A] hover:text-[#087F79]"
            >
              Clear all filters
            </button>
          )}
        </div>
      )}

      {filteredOrders.length > 0 && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-5">
          <p className="text-xs text-gray-500">
            Page {currentPage} of {totalPages}
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={currentPage === 1}
              className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 transition hover:border-[#25BDB8] hover:text-[#087F79] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>

            <button
              type="button"
              onClick={() =>
                setPage((current) => Math.min(totalPages, current + 1))
              }
              disabled={currentPage === totalPages}
              className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 transition hover:border-[#25BDB8] hover:text-[#087F79] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </>
  );
}
