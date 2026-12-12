"use client";

import { useState, type FormEvent } from "react";

type Review = {
  id: string;
  reviewer_name: string;
  rating: number;
  review_text: string;
  created_at: string;
};

export default function ProductReviews({
  productId,
  reviews,
}: {
  productId: string;
  reviews: Review[];
}) {
  const [reviewerName, setReviewerName] = useState("");
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const average = reviews.length
    ? reviews.reduce((total, review) => total + Number(review.rating), 0) /
      reviews.length
    : 0;

  async function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/product-reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          reviewerName,
          rating,
          reviewText,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.error || "Unable to submit your review.");
        return;
      }

      setMessage(result.message);
      setReviewerName("");
      setReviewText("");
      setRating(5);
    } catch {
      setError("A connection problem prevented your review from being submitted.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="mt-8 rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-gray-100 pb-4">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Customer Reviews</h2>
          <p className="mt-1 text-xs text-gray-500">
            Share your experience and help other customers make informed choices.
          </p>
        </div>

        {reviews.length > 0 && (
          <div className="text-right">
            <p className="text-xl font-bold text-gray-900">
              {average.toFixed(1)}{" "}
              <span className="text-[#25BDB8]">★</span>
            </p>
            <p className="text-xs text-gray-500">
              {reviews.length} approved{" "}
              {reviews.length === 1 ? "review" : "reviews"}
            </p>
          </div>
        )}
      </div>

      <div className="mt-4 space-y-4">
        {reviews.length === 0 ? (
          <p className="rounded-lg bg-[#F7F4EC] px-4 py-3 text-sm text-gray-600">
            No approved reviews yet. Be the first to share your experience.
          </p>
        ) : (
          reviews.map((review) => (
            <article
              key={review.id}
              className="border-b border-gray-100 pb-4 last:border-0 last:pb-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-gray-900">
                    {review.reviewer_name}
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-[#159F9A]">
                    Customer review
                  </p>
                </div>
                <div className="text-right">
                  <p
                    className="tracking-wide text-[#25BDB8]"
                    aria-label={`${review.rating} out of 5 stars`}
                  >
                    {"★".repeat(Number(review.rating))}
                    {"☆".repeat(5 - Number(review.rating))}
                  </p>
                  <p className="text-[11px] text-gray-400">
                    {new Date(review.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-gray-600">
                {review.review_text}
              </p>
            </article>
          ))
        )}
      </div>

      <div className="mt-6 rounded-xl bg-[#F7F4EC] p-4 sm:p-5">
        <h3 className="text-base font-bold text-gray-900">
          Share your experience
        </h3>
        <p className="mt-1 text-xs leading-5 text-gray-600">
          Anyone can share feedback. Our team checks every submission, and
          approved reviews appear on the product page.
        </p>

        <form onSubmit={submitReview} className="mt-4 space-y-3">
          <label className="block text-xs font-semibold text-gray-700">
            Your name
            <input
              required
              maxLength={120}
              value={reviewerName}
              onChange={(event) => setReviewerName(event.target.value)}
              placeholder="Enter your name"
              autoComplete="name"
              className="mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm font-normal outline-none focus:border-[#25BDB8] focus:ring-0"
            />
          </label>

          <fieldset>
            <legend className="text-xs font-semibold text-gray-700">
              Your rating
            </legend>
            <div className="mt-1 flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setRating(value)}
                  aria-label={`Rate ${value} out of 5 stars`}
                  aria-pressed={rating === value}
                  className={`rounded px-1 text-2xl transition ${
                    value <= rating ? "text-[#25BDB8]" : "text-gray-300"
                  }`}
                >
                  ★
                </button>
              ))}
              <span className="ml-2 text-xs text-gray-500">
                {rating} / 5
              </span>
            </div>
          </fieldset>

          <label className="block text-xs font-semibold text-gray-700">
            Your review
            <textarea
              required
              minLength={10}
              maxLength={2000}
              rows={4}
              value={reviewText}
              onChange={(event) => setReviewText(event.target.value)}
              placeholder="Tell other customers about your experience..."
              className="mt-1.5 w-full resize-y rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm font-normal outline-none focus:border-[#25BDB8] focus:ring-0"
            />
            <span className="mt-1 block text-right text-[11px] font-normal text-gray-400">
              {reviewText.length}/2,000 characters
            </span>
          </label>

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}
          {message && (
            <p role="status" className="rounded-lg bg-[#25BDB8]/10 px-3 py-2 text-xs text-[#087E79]">
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-[#25BDB8] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#159F9A] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Submitting..." : "Submit Review"}
          </button>
        </form>
      </div>
    </section>
  );
}
