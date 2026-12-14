import { NextResponse } from "next/server";
import { createHmac } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase-admin";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const MAX_BODY_BYTES = 16 * 1024;

function response(
  body: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {}
) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
      Pragma: "no-cache",
      ...extraHeaders,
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
    const contentLength = Number(request.headers.get("content-length") || 0);

    if (contentLength > MAX_BODY_BYTES) {
      return response({ error: "Your submission is too large." }, 413);
    }

    const rawBody = await request.text();

    if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
      return response({ error: "Your submission is too large." }, 413);
    }

    let parsedBody: unknown;

    try {
      parsedBody = JSON.parse(rawBody);
    } catch {
      return response({ error: "Invalid submission." }, 400);
    }

    if (
      !parsedBody ||
      typeof parsedBody !== "object" ||
      Array.isArray(parsedBody)
    ) {
      return response({ error: "Invalid submission." }, 400);
    }

    const body = parsedBody as Record<string, unknown>;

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
      return response(
        { error: "Enter your name (up to 120 characters)." },
        400
      );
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
      return response(
        { error: "This product is unavailable for review." },
        404
      );
    }

    const clientIp = request.headers.get("x-real-ip")?.trim();

    if (!clientIp && process.env.NODE_ENV !== "development") {
      console.error("[PRODUCT REVIEW] Client IP header is unavailable.");
      return response(
        { error: "Unable to process your submission right now." },
        503
      );
    }

    const identifier = clientIp || "local-development";
    const hashSecret = process.env.SUPABASE_SECRET_KEY;

    if (!hashSecret) {
      console.error("[PRODUCT REVIEW] Rate-limit hashing secret is unavailable.");
      return response(
        { error: "Unable to process your submission right now." },
        503
      );
    }

    const identifierHash = createHmac("sha256", hashSecret)
      .update(identifier)
      .digest("hex");

    const { data: rateLimit, error: rateLimitError } =
      await supabaseAdmin.rpc("consume_product_review_rate_limit", {
        p_identifier_hash: identifierHash,
      });

    if (
      rateLimitError ||
      !rateLimit ||
      typeof rateLimit.allowed !== "boolean"
    ) {
      console.error(
        "[PRODUCT REVIEW] Rate-limit check failed:",
        rateLimitError
      );
      return response(
        { error: "Unable to process your submission right now." },
        503
      );
    }

    if (!rateLimit.allowed) {
      const retryAfter = Math.max(
        1,
        Number(rateLimit.retry_after_seconds) || 3600
      );

      return response(
        {
          error: "You have reached the review submission limit. Please try again later.",
        },
        429,
        { "Retry-After": String(retryAfter) }
      );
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
          error:
            process.env.NODE_ENV === "development"
              ? `Unable to save your review: ${insertError.message}`
              : "Unable to save your review.",
        },
        500
      );
    }

    return response(
      {
        success: true,
        message:
          "Thank you. Your review has been submitted and is awaiting approval.",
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
