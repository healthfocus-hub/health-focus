import Link from "next/link";
import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export const instant = false;

type Customer = {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
};

type Order = {
  customer_id: string | null;
  total: number | string;
  currency: string | null;
};

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await connection();

  const { q = "" } = await searchParams;
  const search = q.trim().toLowerCase();

  const supabase = await createSupabaseServerClient();

  const { data: customers, error: customerError } = await supabase
    .from("customers")
    .select("id, full_name, phone, email")
    .order("full_name", { ascending: true });

  const { data: orders, error: orderError } = await supabase
    .from("orders")
    .select("customer_id, total, currency");

  const stats = new Map<
    string,
    { count: number; totals: Map<string, number> }
  >();

  for (const order of (orders ?? []) as Order[]) {
    if (!order.customer_id) continue;

    const current = stats.get(order.customer_id) ?? {
      count: 0,
      totals: new Map<string, number>(),
    };

    const currency = order.currency || "USD";
    current.count += 1;
    current.totals.set(
      currency,
      (current.totals.get(currency) ?? 0) + Number(order.total || 0)
    );

    stats.set(order.customer_id, current);
  }

  const allCustomers = (customers ?? []) as Customer[];

  const newCustomers = allCustomers.filter(
    (customer) => (stats.get(customer.id)?.count ?? 0) === 1
  ).length;

  const returningCustomers = allCustomers.filter(
    (customer) => (stats.get(customer.id)?.count ?? 0) > 1
  ).length;

  const customersWithOrders = allCustomers.filter(
    (customer) => (stats.get(customer.id)?.count ?? 0) > 0
  ).length;

  const totalOrders = orders?.filter((order) => order.customer_id).length ?? 0;

  const filteredCustomers = allCustomers.filter((customer) => {
    const name = customer.full_name.toLowerCase();
    const phone = customer.phone.toLowerCase();

    return name.includes(search) || phone.includes(search);
  });

  return (
    <main className="min-h-screen bg-[#F7F4EC] text-[#111111]">
      <div className="mx-auto max-w-7xl px-6 py-10">
        <header>
          <Link
            href="/admin"
            className="text-sm text-[#111111]/65 transition hover:text-[#25BDB8]"
          >
            ← Dashboard
          </Link>

          <h1 className="mt-4 text-3xl font-semibold">Customers</h1>
          <p className="mt-2 text-sm text-[#111111]/60">
            View and understand your customer activity.
          </p>
        </header>

        <section className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#25BDB8]/20 bg-white p-6 shadow-sm">
            <p className="text-sm text-[#111111]/60">Total Customers</p>
            <h2 className="mt-3 text-3xl font-semibold">
              {allCustomers.length}
            </h2>
          </div>

          <div className="rounded-2xl border border-[#25BDB8]/20 bg-white p-6 shadow-sm">
            <p className="text-sm text-[#111111]/60">Customers With Orders</p>
            <h2 className="mt-3 text-3xl font-semibold">
              {customersWithOrders}
            </h2>
          </div>

          <div className="rounded-2xl border border-[#25BDB8]/20 bg-white p-6 shadow-sm">
            <p className="text-sm text-[#111111]/60">Total Customer Orders</p>
            <h2 className="mt-3 text-3xl font-semibold">{totalOrders}</h2>
          </div>
        </section>

        <section className="mt-8">
          <h2 className="mb-4 text-xl font-semibold">Customer Insights</h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#25BDB8]/20 bg-white p-6 shadow-sm">
              <p className="text-sm text-[#111111]/60">New Customers</p>
              <h3 className="mt-3 text-3xl font-semibold">{newCustomers}</h3>
              <p className="mt-2 text-sm text-[#111111]/60">
                Customers with one order
              </p>
            </div>

            <div className="rounded-2xl border border-[#25BDB8]/20 bg-white p-6 shadow-sm">
              <p className="text-sm text-[#111111]/60">Returning Customers</p>
              <h3 className="mt-3 text-3xl font-semibold">
                {returningCustomers}
              </h3>
              <p className="mt-2 text-sm text-[#111111]/60">
                Customers with multiple orders
              </p>
            </div>
          </div>
        </section>

        <section className="mt-8 rounded-2xl border border-[#25BDB8]/20 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-xl font-semibold">Customer List</h2>

          <form
            action="/admin/customers"
            method="GET"
            className="mt-5 flex flex-col gap-3 sm:flex-row"
          >
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Search by customer name or phone number..."
              className="min-w-0 flex-1 rounded-xl border border-[#25BDB8]/30 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-[#111111]/40 focus:border-[#25BDB8] focus:ring-2 focus:ring-[#25F4EE]/40"
            />

            <button
              type="submit"
              className="rounded-xl bg-[#25BDB8] px-6 py-3 text-sm font-semibold text-[#111111] transition hover:bg-[#25F4EE]"
            >
              Search
            </button>

            {search && (
              <Link
                href="/admin/customers"
                className="rounded-xl border border-[#25BDB8]/30 px-6 py-3 text-center text-sm font-medium text-[#111111] transition hover:bg-[#25F4EE]/20"
              >
                Clear
              </Link>
            )}
          </form>

          {customerError || orderError ? (
            <p className="mt-6 text-sm text-red-600">
              Unable to load customer information. Please check permissions.
            </p>
          ) : filteredCustomers.length === 0 ? (
            <p className="mt-6 text-sm text-[#111111]/60">
              {search
                ? "No customers match your search."
                : "No customers found yet."}
            </p>
          ) : (
            <div className="mt-6 space-y-4">
              {filteredCustomers.map((customer) => {
                const customerStats = stats.get(customer.id);
                const orderCount = customerStats?.count ?? 0;

                const customerType =
                  orderCount === 0
                    ? "Registered Customer"
                    : orderCount === 1
                      ? "New Customer"
                      : "Returning Customer";

                return (
                  <Link
                    href={`/admin/customers/${customer.id}`}
                    key={customer.id}
                    className="block rounded-xl border border-[#25BDB8]/20 p-4 transition hover:border-[#25BDB8] hover:bg-[#25F4EE]/10 hover:shadow-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="font-semibold">{customer.full_name}</h3>
                      <span className="rounded-full bg-[#25F4EE]/25 px-3 py-1 text-xs font-medium text-[#111111]">
                        {customerType}
                      </span>
                    </div>

                    <p className="mt-2 text-sm text-[#111111]/75">
                      {customer.phone}
                    </p>

                    <p className="mt-1 text-sm text-[#111111]/60">
                      {customer.email || "No email provided"}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
                      <span className="text-[#111111]/75">
                        Orders: {orderCount}
                      </span>

                      <span className="text-[#111111]/75">
                        Spending:{" "}
                        {customerStats?.totals.size
                          ? Array.from(customerStats.totals.entries())
                              .map(
                                ([currency, total]) =>
                                  `${currency} ${total.toFixed(2)}`
                              )
                              .join(" · ")
                          : "0.00"}
                      </span>
                    </div>

                    <p className="mt-3 text-sm font-medium text-[#25BDB8]">
                      View customer details →
                    </p>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
