"use client";

import { useState } from "react";

type Props = {
  orderId: string;
  paymentStatus: string;
  paymentMethod: string | null;
};

export default function PaymentVerifier({
  orderId,
  paymentStatus,
  paymentMethod,
}: Props) {
  const [status, setStatus] = useState(paymentStatus || "pending");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const isCash = paymentMethod === "cash_on_delivery";

  async function verifyPayment() {
    const confirmed = window.confirm(
      isCash
        ? "Confirm that you have received the cash payment for this order?"
        : "Have you checked and confirmed that this payment was received?"
    );

    if (!confirmed) return;

    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/orders/payment", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ orderId }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Payment verification failed.");
      }

      setStatus("paid");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  if (status === "paid") {
    return (
      <div className="mt-3 rounded-xl border border-[#25BDB8] bg-[#25F4EE]/10 px-4 py-3 text-sm font-semibold text-[#087F79]">
        ✓ Payment Verified
      </div>
    );
  }

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={verifyPayment}
        disabled={loading}
        className="rounded-xl bg-[#25BDB8] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#159F9A] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading
          ? "Verifying..."
          : isCash
            ? "Confirm Cash Received"
            : "Mark as Paid"}
      </button>

      {error && (
        <p className="mt-2 text-sm text-red-600">{error}</p>
      )}
    </div>
  );
}
