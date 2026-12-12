"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

type Review = {
  id: string;
  product_id: string;
  reviewer_name: string;
  rating: number;
  review_text: string;
  status: string;
  created_at: string;
  product_name: string;
  product_slug: string;
  order_number: string;
};

export default function ReviewsManager({ reviews }: { reviews: Review[] }) {
  const [filter, setFilter] = useState("pending");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const counts = useMemo(
    () => ({
      all: reviews.length,
      pending: reviews.filter((review) => review.status === "pending").length,
      approved: reviews.filter((review) => review.status === "approved").length,
      rejected: reviews.filter((review) => review.status === "rejected").length,
    }),
    [reviews]
  );

  const visibleReviews = reviews.filter(
    (review) => filter === "all" || review.status === filter
  );

  async function moderate(reviewId: string, status: "approved" | "rejected") {
    setBusyId(reviewId);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/admin/product-reviews", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewId, status }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to update review.");
      }

      setMessage(result.message || "Review updated.");
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update review.");
      setBusyId(null);
    }
  }

  return (
    <>
      <section className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(["pending", "approved", "rejected", "all"] as const).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setFilter(status)}
            className={`rounded-xl border p-4 text-left transition ${
              filter === status
                ? "border-[#25BDB8] bg-[#25F4EE]/15"
                : "border-gray-200 bg-white hover:border-[#25BDB8]/60"
            }`}
          >
            <span className="block text-xs font-medium capitalize text-gray-500">
              {status === "all" ? "All reviews" : status}
            </span>
            <span className="mt-1 block text-2xl font-bold tabular-nums">
              {counts[status]}
            </span>
          </button>
        ))}
      </section>

      {message && (
        <p className="mt-4 rounded-xl bg-[#25BDB8]/10 p-3 text-sm text-[#147F7B]">
          {message}
        </p>
      )}
      {error && (
        <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="mt-6 flex items-center justify-between border-b border-gray-200 pb-3">
        <h2 className="text-sm font-bold">
          {filter === "all" ? "All submissions" : `${filter} reviews`}
        </h2>
        <span className="text-xs text-gray-500">
          {visibleReviews.length} shown
        </span>
      </div>

      {visibleReviews.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-gray-100 bg-white p-8 text-center">
          <p className="font-semibold">No reviews in this section</p>
          <p className="mt-1 text-sm text-gray-500">
            New customer submissions will appear here.
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          {visibleReviews.map((review) => (
            <article
              key={review.id}
              className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-bold">{review.reviewer_name}</p>
                  <p className="mt-1 text-xs text-gray-500">
                    {new Date(review.created_at).toLocaleString("en-GB", {
                      timeZone: "Africa/Juba",
                    })}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                    review.status === "approved"
                      ? "bg-[#25BDB8]/15 text-[#147F7B]"
                      : review.status === "rejected"
                        ? "bg-red-50 text-red-700"
                        : "bg-orange-50 text-orange-700"
                  }`}
                >
                  {review.status}
                </span>
              </div>

              <div className="mt-3 flex items-center gap-1 text-lg text-[#159F9A]" aria-label={`${review.rating} out of 5 stars`}>
                {"★".repeat(review.rating)}
                <span className="text-gray-300">
                  {"★".repeat(5 - review.rating)}
                </span>
              </div>

              <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-gray-700">
                {review.review_text}
              </p>

              <div className="mt-4 rounded-xl bg-[#F7F4EC] p-3 text-xs text-gray-600">
                <p>
                  Product:{" "}
                  {review.product_slug ? (
                    <Link
                      href={`/products/${review.product_slug}`}
                      target="_blank"
                      className="font-semibold text-[#159F9A] hover:underline"
                    >
                      {review.product_name}
                    </Link>
                  ) : (
                    <span className="font-semibold">{review.product_name}</span>
                  )}
                </p>
                <p className="mt-1">
                  Order: {review.order_number || "Order reference unavailable"}
                </p>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {review.status !== "approved" && (
                  <button
                    type="button"
                    disabled={busyId === review.id}
                    onClick={() => moderate(review.id, "approved")}
                    className="rounded-xl bg-[#25BDB8] px-4 py-2.5 text-sm font-semibold text-[#111111] transition hover:bg-[#25F4EE] disabled:opacity-50"
                  >
                    {busyId === review.id ? "Saving..." : "Approve & publish"}
                  </button>
                )}

                {review.status !== "rejected" && (
                  <button
                    type="button"
                    disabled={busyId === review.id}
                    onClick={() => moderate(review.id, "rejected")}
                    className="rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                  >
                    Reject
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
