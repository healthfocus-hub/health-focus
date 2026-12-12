import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import ReviewsManager from "./reviews-manager";

async function ReviewsContent() {
  await connection();

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <p className="mt-8 text-sm text-red-600">
        Please sign in to access reviews.
      </p>
    );
  }

  const { data: profile } = await supabase
    .from("admin_profiles")
    .select("role, is_active")
    .eq("user_id", user.id)
    .maybeSingle();

  if (
    profile?.is_active !== true ||
    (profile.role !== "owner" && profile.role !== "admin")
  ) {
    return (
      <p className="mt-8 text-sm text-red-600">
        You are not authorized to manage reviews.
      </p>
    );
  }

  const { data: reviews, error } = await supabaseAdmin
    .from("product_reviews")
    .select(
      "id, order_id, product_id, reviewer_name, rating, review_text, status, created_at"
    )
    .order("created_at", { ascending: false })
    .limit(300);

  if (error) {
    console.error("[ADMIN REVIEWS] Loading failed:", error.message);

    return (
      <p className="mt-8 rounded-xl bg-white p-5 text-sm text-red-600">
        Unable to load reviews. Please check the database configuration.
      </p>
    );
  }

  const productIds = [
    ...new Set((reviews ?? []).map((review) => review.product_id)),
  ];

  const orderIds = [
    ...new Set(
      (reviews ?? [])
        .map((review) => review.order_id)
        .filter((id): id is string => Boolean(id))
    ),
  ];

  const [productsResult, ordersResult] = await Promise.all([
    productIds.length
      ? supabaseAdmin
          .from("products")
          .select("id, name, slug")
          .in("id", productIds)
      : Promise.resolve({ data: [], error: null }),

    orderIds.length
      ? supabaseAdmin
          .from("orders")
          .select("id, order_number")
          .in("id", orderIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const products = productsResult.data ?? [];
  const orders = ordersResult.data ?? [];

  const reviewList = (reviews ?? []).map((review) => ({
    ...review,
    product_name:
      products.find((product) => product.id === review.product_id)?.name ??
      "Product",
    product_slug:
      products.find((product) => product.id === review.product_id)?.slug ?? "",
    order_number:
      orders.find((order) => order.id === review.order_id)?.order_number ?? "",
  }));

  return <ReviewsManager reviews={reviewList} />;
}

export default function AdminReviewsPage() {
  return (
    <main className="min-h-screen bg-[#F7F4EC] px-4 py-8 text-[#111111] sm:px-6 sm:py-10">
      <div className="mx-auto max-w-5xl">
        <Link
          href="/admin"
          className="text-sm text-gray-500 transition hover:text-[#159F9A]"
        >
          ← Back to Dashboard
        </Link>

        <header className="mt-7">
          <p className="text-sm font-medium text-[#159F9A]">
            SALES & CUSTOMERS
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">
            Product Reviews
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-500">
            Review customer feedback before publishing it on your product pages.
            Anyone can submit a review, but all submissions require your approval.
          </p>
        </header>

        <Suspense
          fallback={
            <div className="mt-8 rounded-xl bg-white p-5 text-sm text-gray-500">
              Loading product reviews...
            </div>
          }
        >
          <ReviewsContent />
        </Suspense>
      </div>
    </main>
  );
}
