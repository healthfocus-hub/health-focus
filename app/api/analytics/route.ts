import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MAX_BODY_BYTES = 16 * 1024;

function response(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
      Pragma: "no-cache",
    },
  });
}

export async function POST(request: Request) {
  try {
    const contentLength = Number(request.headers.get("content-length") || 0);

    if (contentLength > MAX_BODY_BYTES) {
      return response({ error: "Request is too large." }, 413);
    }

    const rawBody = await request.text();

    if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
      return response({ error: "Request is too large." }, 413);
    }

    let parsedBody: unknown;

    try {
      parsedBody = JSON.parse(rawBody);
    } catch {
      return response({ error: "Invalid request." }, 400);
    }

    if (
      !parsedBody ||
      typeof parsedBody !== "object" ||
      Array.isArray(parsedBody)
    ) {
      return response({ error: "Invalid request." }, 400);
    }

    const body = parsedBody as Record<string, unknown>;

    const visitorId =
      typeof body.visitorId === "string" ? body.visitorId.trim() : "";
    const sessionId =
      typeof body.sessionId === "string" ? body.sessionId.trim() : "";
    const eventType =
      typeof body.eventType === "string" ? body.eventType : "";
    const pagePath =
      typeof body.pagePath === "string" ? body.pagePath.trim() : "";
    const productId =
      typeof body.productId === "string" ? body.productId.trim() : "";

    if (!UUID_PATTERN.test(visitorId) || !UUID_PATTERN.test(sessionId)) {
      return response({ error: "Invalid visitor session." }, 400);
    }

    if (eventType !== "page_view" && eventType !== "product_view") {
      return response({ error: "Invalid event type." }, 400);
    }

    if (
      !pagePath.startsWith("/") ||
      pagePath.length > 500 ||
      pagePath.includes("?") ||
      pagePath.includes("#") ||
      pagePath.includes("\\") ||
      pagePath === "/admin" ||
      pagePath.startsWith("/admin/") ||
      pagePath === "/api" ||
      pagePath.startsWith("/api/")
    ) {
      return response({ error: "Invalid page path." }, 400);
    }

    let productName: string | null = null;

    if (eventType === "product_view") {
      if (!UUID_PATTERN.test(productId)) {
        return response({ error: "Invalid product." }, 400);
      }

      const { data: product, error: productError } = await supabaseAdmin
        .from("products")
        .select("id, name, slug")
        .eq("id", productId)
        .eq("status", "published")
        .maybeSingle();

      if (productError) {
        console.error("[ANALYTICS] Product lookup failed:", productError);
        return response({ error: "Unable to record this view." }, 500);
      }

      if (!product || pagePath !== `/products/${product.slug}`) {
        return response({ error: "Product is unavailable." }, 404);
      }

      productName = product.name;
    } else if (body.productId !== undefined && body.productId !== null) {
      return response({ error: "Unexpected product details." }, 400);
    }

    const { data, error } = await supabaseAdmin.rpc(
      "record_store_analytics_event",
      {
        p_visitor_id: visitorId,
        p_session_id: sessionId,
        p_event_type: eventType,
        p_page_path: pagePath,
        p_product_id: eventType === "product_view" ? productId : null,
        p_product_name: productName,
      }
    );

    if (error) {
      console.error("[ANALYTICS] Event recording failed:", error);
      return response({ error: "Unable to record this view." }, 500);
    }

    return response({ success: true, recorded: data === true });
  } catch (error) {
    console.error("[ANALYTICS] Unexpected error:", error);
    return response({ error: "Unable to record this view." }, 500);
  }
}
