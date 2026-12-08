import Link from "next/link";
import { Suspense } from "react";

type Props = {
  searchParams: Promise<{
    order?: string;
  }>;
};

export default function OrderConfirmationPage({ searchParams }: Props) {
  return (
    <main className="min-h-screen bg-[#F7F4EC] px-5 py-16">
      <div className="mx-auto max-w-xl rounded-3xl border border-[#25BDB8]/20 bg-white p-8 text-center shadow-sm sm:p-12">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-[#25F4EE]/20">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="42"
            height="42"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#25BDB8"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </div>

        <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-[#25BDB8]">
          Order received
        </p>

        <h1 className="mb-3 text-3xl font-bold text-[#111111]">
          Thank you!
        </h1>

        <p className="mb-8 text-sm leading-6 text-[#111111]/60">
          Your order has been placed successfully.
          Our team will contact you to confirm your order.
        </p>

        <div className="mb-8 rounded-2xl bg-[#F7F4EC] p-5">
          <p className="mb-2 text-xs font-medium text-[#111111]/60">
            YOUR ORDER NUMBER
          </p>

          <Suspense
            fallback={
              <p className="text-sm text-[#111111]/50">
                Retrieving your order number...
              </p>
            }
          >
            <OrderNumber searchParams={searchParams} />
          </Suspense>

          <div className="mt-5 border-t border-[#25BDB8]/20 pt-4">
            <p className="text-xs text-[#111111]/60">
              Order status
            </p>
            <p className="mt-1 text-sm font-semibold text-[#25BDB8]">
              Pending confirmation
            </p>
          </div>
        </div>

        <Link
          href="/"
          className="block w-full rounded-full bg-[#25BDB8] px-6 py-4 text-sm font-semibold text-[#111111] transition hover:bg-[#25F4EE]"
        >
          Continue Shopping
        </Link>

        <p className="mt-6 text-xs text-[#111111]/40">
          Health Focus — Your health. Our focus.
        </p>
      </div>
    </main>
  );
}

async function OrderNumber({ searchParams }: Props) {
  const { order } = await searchParams;

  return (
    <p className="break-all text-sm font-bold text-[#111111]">
      {order || "Order number unavailable"}
    </p>
  );
}
