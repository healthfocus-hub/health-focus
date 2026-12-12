import Link from "next/link";
import { Suspense } from "react";

type Props = {
  searchParams: Promise<{
    order?: string;
  }>;
};

export default function OrderConfirmationPage({ searchParams }: Props) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7F4EC] px-6 py-3 sm:px-5 sm:py-8">
      <div className="mx-auto w-full max-w-[300px] rounded-2xl border border-[#25BDB8]/20 bg-white p-3 text-center shadow-sm sm:max-w-md sm:rounded-3xl sm:p-7">
        <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-[#25F4EE]/20 sm:mb-3 sm:h-14 sm:w-14">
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
            className="h-5 w-5 sm:h-7 sm:w-7"
          >
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </div>

        <p className="mb-1 text-[9px] font-bold uppercase tracking-[0.16em] text-[#25BDB8] sm:mb-2 sm:text-xs sm:tracking-[0.2em]">
          Order received
        </p>

        <h1 className="mb-1 text-lg font-bold text-[#111111] sm:mb-2 sm:text-2xl">
          Thank you!
        </h1>

        <p className="mb-3 text-[11px] leading-[1.25rem] text-[#111111]/60 sm:mb-4 sm:text-sm sm:leading-5">
          Your order has been placed successfully.
          Our team will contact you to confirm your order.
        </p>

        <div className="mb-3 rounded-xl bg-[#F7F4EC] p-2.5 sm:mb-4 sm:rounded-2xl sm:p-4">
          <p className="mb-1 text-[9px] font-medium text-[#111111]/60 sm:mb-2 sm:text-xs">
            YOUR ORDER NUMBER
          </p>

          <Suspense
            fallback={
              <p className="text-xs text-[#111111]/50 sm:text-sm">
                Retrieving your order number...
              </p>
            }
          >
            <OrderNumber searchParams={searchParams} />
          </Suspense>

          <div className="mt-2 border-t border-[#25BDB8]/20 pt-2 sm:mt-3 sm:pt-3">
            <p className="text-[10px] text-[#111111]/60 sm:text-xs">
              Order status
            </p>
            <p className="mt-0.5 text-xs font-semibold text-[#25BDB8] sm:mt-1 sm:text-sm">
              Pending confirmation
            </p>
          </div>
        </div>

        <Link
          href="/track-order"
          className="mb-2 block w-full rounded-full border border-[#25BDB8] bg-white px-4 py-2 text-[11px] font-semibold text-[#168E8A] transition hover:bg-[#E9FBFA] sm:mb-3 sm:px-6 sm:py-3 sm:text-sm"
        >
          Track This Order
        </Link>

        <p className="mb-3 text-[9px] leading-4 text-[#111111]/50 sm:mb-4 sm:text-xs">
          Use the order number above and the phone number you entered at checkout.
        </p>

        <Link
          href="/"
          className="block w-full rounded-full bg-[#25BDB8] px-4 py-2 text-[11px] font-semibold text-[#111111] transition hover:bg-[#25F4EE] sm:px-6 sm:py-3 sm:text-sm"
        >
          Continue Shopping
        </Link>

        <p className="mt-2 text-[9px] text-[#111111]/40 sm:mt-3 sm:text-xs">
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
