"use client";

import Link from "next/link";
import StorefrontCartButton from "@/app/components/storefront-cart-button";
import { useEffect, useState } from "react";

type PaymentOptions = {
  bankTransfer: null | {
    enabled: boolean;
    bankName: string;
    accountName: string;
    accountNumber: string;
    currency: string;
  };
  mtn: null | {
    enabled: boolean;
    number: string;
    accountName: string;
  };
  cashOnDelivery: boolean;
};

const whatsapp = "https://wa.me/211924199916?text=" +
  encodeURIComponent("Hello Health Focus, I need help with an order.");

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-[#25BDB8]/20 bg-white p-5 shadow-sm sm:p-7">
      <h2 className="text-lg font-bold text-[#111111]">{title}</h2>
      <div className="mt-3 space-y-3 text-sm leading-6 text-gray-600">
        {children}
      </div>
    </section>
  );
}

export default function HelpPage() {
  const [payments, setPayments] = useState<PaymentOptions | null>(null);
  const [paymentError, setPaymentError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadPaymentOptions() {
      try {
        const response = await fetch("/api/payment-options", {
          cache: "no-store",
        });
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "Payment instructions are unavailable.");
        }

        if (active) setPayments(result.options);
      } catch {
        if (active) {
          setPaymentError("Current payment instructions could not be loaded. Please contact our team.");
        }
      }
    }

    loadPaymentOptions();

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="min-h-screen bg-[#F7F4EC] text-[#111111]">
      <header className="border-b border-gray-100 bg-white">
  <div className="mx-auto max-w-5xl px-4 sm:px-6">
    <div className="flex items-center justify-between gap-2 py-3 sm:hidden">
      <Link href="/" aria-label="Health Focus home" className="shrink-0">
        <span className="block text-xl font-black">
          Health <span className="text-[#25BDB8]">Focus</span>
        </span>
        <span className="block text-[10px] text-gray-500">
          Your health. Our focus.
        </span>
      </Link>

      <nav aria-label="Store navigation" className="flex items-center gap-1">
        <Link
          href="/shop"
          className="storefront-interactive whitespace-nowrap rounded-full px-1 py-2 text-[11px] font-semibold text-gray-700 hover:text-[#25BDB8]"
        >
          Shop
        </Link>
        <Link
          href="/track-order"
          className="storefront-interactive whitespace-nowrap rounded-full px-2 py-2 text-[11px] font-semibold text-gray-700 hover:text-[#25BDB8]"
        >
          Track Order
        </Link>
        <StorefrontCartButton />
      </nav>
    </div>

    <div className="hidden items-center justify-between py-4 sm:flex">
      <Link href="/" className="text-xl font-black">
        Health <span className="text-[#25BDB8]">Focus</span>
      </Link>
      <nav className="flex items-center gap-4 text-xs font-semibold sm:text-sm">
        <Link href="/shop" className="text-gray-600 hover:text-[#25BDB8]">
          Shop
        </Link>
        <Link href="/track-order" className="text-gray-600 hover:text-[#25BDB8]">
          Track Order
        </Link>
        <StorefrontCartButton />
      </nav>
    </div>
  </div>
</header>

      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="mb-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#168E8A]">
            Customer support
          </p>
          <h1 className="mt-2 text-3xl font-black sm:text-4xl">
            Help Centre
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-gray-600">
            Find answers about ordering, payments, delivery, order tracking
            and returns at Health Focus.
          </p>
        </div>

        <div className="space-y-4">
          <Section title="1. How to place an order">
            <ol className="list-decimal space-y-2 pl-5">
              <li>Browse the shop and open the product you want.</li>
              <li>Add products to your cart and review your selections.</li>
              <li>Continue to checkout and enter your name, phone number and delivery address.</li>
              <li>Select whether delivery is within Juba or outside Juba. For locations outside Juba, enter your town or location.</li>
              <li>Choose an available payment method and submit your order.</li>
            </ol>
            <p>
              You can place an order without creating a customer account.
            </p>
          </Section>

          <Section title="2. Payment methods">
            <p>
              Available payment methods are controlled by Health Focus and
              may change. The currently enabled options are shown below.
            </p>

            {paymentError && (
              <p className="rounded-lg bg-amber-50 p-3 text-amber-800">
                {paymentError}
              </p>
            )}

            {!payments && !paymentError && (
              <p className="text-gray-500">Loading current payment options...</p>
            )}

            {payments?.bankTransfer && (
              <div className="rounded-xl bg-[#E9FBFA] p-4">
                <h3 className="font-bold text-[#111111]">Bank Transfer</h3>
                <p>Bank: {payments.bankTransfer.bankName}</p>
                <p>Account name: {payments.bankTransfer.accountName}</p>
                <p className="break-all">Account number: {payments.bankTransfer.accountNumber}</p>
                <p>Account currency: {payments.bankTransfer.currency}</p>
                <p className="mt-2">
                  Transfer the order amount and enter your transaction
                  reference during checkout. The payment is manually verified
                  by our team.
                </p>
              </div>
            )}

            {payments?.mtn && (
              <div className="rounded-xl bg-[#E9FBFA] p-4">
                <h3 className="font-bold text-[#111111]">MTN Mobile Money</h3>
                <p>Receiving name: {payments.mtn.accountName}</p>
                <p>Receiving number: {payments.mtn.number}</p>
                <p className="mt-2">
                  Send the order amount and enter your transaction reference
                  during checkout. The payment is manually verified by our team.
                </p>
              </div>
            )}

            {payments?.cashOnDelivery && (
              <div className="rounded-xl bg-[#F7F4EC] p-4">
                <h3 className="font-bold text-[#111111]">Cash on Delivery</h3>
                <p>
                  Pay when your order is delivered or collected, according to
                  the arrangements confirmed by Health Focus.
                </p>
              </div>
            )}

            {payments && !payments.bankTransfer && !payments.mtn && !payments.cashOnDelivery && (
              <p>No payment methods are currently available. Please contact us.</p>
            )}

            <p>
              For bank transfer and MTN payments, submitting a transaction
              reference does not itself confirm payment. Wait for verification
              from Health Focus.
            </p>
          </Section>

          <Section title="3. Delivery fees and locations">
            <p>Health Focus currently delivers within Juba and to other locations in South Sudan.</p>
            <ul className="list-disc space-y-2 pl-5">
              <li>Within Juba: USD $2 when the product subtotal is below $150.</li>
              <li>Outside Juba: USD $5 when the product subtotal is below $150.</li>
              <li>Free delivery when the product subtotal is $150 or more.</li>
            </ul>
            <p>
              The product subtotal is calculated before delivery charges.
              For SSP orders, delivery fees and the free-delivery threshold
              are converted using the exchange rate configured by Health Focus.
            </p>
            <p>
              Your checkout displays the delivery fee and final amount before
              you submit your order. Always review these details before ordering.
            </p>
          </Section>

          <Section title="4. How to track an order">
            <p>
              You do not need a customer account to track your order. Open
              the tracking page and enter your order number and the exact
              phone number used at checkout.
            </p>
            <Link
              href="/track-order"
              className="inline-flex items-center rounded-full bg-[#25BDB8] px-4 py-2.5 text-sm font-semibold text-[#111111] hover:bg-[#25F4EE]"
            >
              Track your order
            </Link>
          </Section>

          <Section title="5. Returns and refunds">
            <p>
              Eligible products may be returned within 7 days from the date
              you receive them.
            </p>
            <p>To qualify, the product must be:</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Sealed.</li>
              <li>Unopened and unused.</li>
              <li>Undamaged.</li>
            </ul>
            <p>
              Contact Health Focus before sending a product back. Our team
              will review the request and explain the next steps.
            </p>
            <p>
              Refund eligibility, method and arrangements are assessed
              individually. Contact us for confirmation; a refund is not
              automatic merely because a return request is submitted.
            </p>
          </Section>

          <Section title="6. Order changes and cancellations">
            <p>
              If you need to correct your delivery details, change an order
              or request cancellation, contact Health Focus as soon as
              possible and provide your order number.
            </p>
            <p>
              Changes may not be possible after an order has already been
              prepared or dispatched. Our team will confirm what can be done.
            </p>
          </Section>

          <Section title="7. Need more help?">
            <p>
              For product questions, delivery enquiries, payment verification,
              returns or refunds, contact our customer support team on WhatsApp.
            </p>
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center rounded-full bg-[#25BDB8] px-4 py-2.5 text-sm font-semibold text-[#111111] hover:bg-[#25F4EE]"
            >
              Chat with Health Focus on WhatsApp
            </a>
            <p className="text-xs text-gray-500">
              When contacting us about an existing order, include your order number.
            </p>
          </Section>
        </div>

      </div>

    </main>
  );
}
