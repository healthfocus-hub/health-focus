import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function response(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
      Pragma: "no-cache",
    },
  });
}

function diagnostic(message: string) {
  return process.env.NODE_ENV === "development"
    ? { debug: message }
    : {};
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const productId =
      typeof body.productId === "string" ? body.productId.trim() : "";
    const reviewerName =
      typeof body.reviewerName === "string" ? body.reviewerName.trim() : "";
    const reviewText =
      typeof body.reviewText === "string" ? body.reviewText.trim() : "";
    const rating = Number(body.rating);

    if (!UUID_PATTERN.test(productId)) {
      return response({ error: "Invalid product." }, 400);
    }

    if (!reviewerName || reviewerName.length > 120) {
      return response({ error: "Enter your name (up to 120 characters)." }, 400);
    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return response({ error: "Choose a rating from 1 to 5 stars." }, 400);
    }

    if (reviewText.length < 10 || reviewText.length > 2000) {
      return response(
        { error: "Your review must be between 10 and 2,000 characters." },
        400
      );
    }

    const { data: product, error: productError } = await supabaseAdmin
      .from("products")
      .select("id")
      .eq("id", productId)
      .eq("status", "published")
      .maybeSingle();

    if (productError) {
      console.error("[PRODUCT REVIEW] Product lookup failed:", productError);
      return response(
        {
          error: "Unable to check this product right now.",
          ...diagnostic(productError.message),
        },
        500
      );
    }

    if (!product) {
      return response({ error: "This product is unavailable for review." }, 404);
    }

    const { error: insertError } = await supabaseAdmin
      .from("product_reviews")
      .insert({
        order_id: null,
        product_id: productId,
        reviewer_name: reviewerName,
        rating,
        review_text: reviewText,
        status: "pending",
      });

    if (insertError) {
      console.error("[PRODUCT REVIEW] Submission failed:", insertError);
      return response(
        {
          error: process.env.NODE_ENV === "development"
            ? `Unable to save your review: ${insertError.message}`
            : "Unable to save your review.",
        },
        500
      );
    }

    return response(
      {
        success: true,
        message: "Thank you. Your review has been submitted and is awaiting approval.",
      },
      201
    );
  } catch (error) {
    const details = error instanceof Error ? error.message : String(error);
    console.error("[PRODUCT REVIEW] Unexpected error:", error);

    return response(
      {
        error: "Unable to submit your review right now.",
        ...diagnostic(details),
      },
      500
    );
  }
}
