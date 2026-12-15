import { NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase-admin";


const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MAX_BODY_BYTES = 16 * 1024;
const MAX_PRODUCTS = 100;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function hashCode(code: string) {
  return createHash("sha256").update(code).digest("hex");
}

function validProductIds(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= MAX_PRODUCTS &&
    value.every(
      (id) => typeof id === "string" && UUID_PATTERN.test(id)
    )
  );
}

async function publishedProductIds(ids: string[]) {
  const uniqueIds = [...new Set(ids)];

  if (uniqueIds.length === 0) return [];

  const { data, error } = await supabaseAdmin
    .from("products")
    .select("id")
    .eq("status", "published")
    .in("id", uniqueIds);

  if (error) throw error;

  const publishedIds = new Set((data ?? []).map((product) => product.id));

  if (publishedIds.size !== uniqueIds.length) {
    throw new Error("One or more products are unavailable.");
  }

  return uniqueIds;
}

export async function POST(request: Request) {
  try {
    const contentLength = Number(request.headers.get("content-length") || 0);

    if (contentLength > MAX_BODY_BYTES) {
      return json({ error: "Request too large." }, 413);
    }

    const rawBody = await request.text();

    if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
      return json({ error: "Request too large." }, 413);
    }

    let body: unknown;

    try {
      body = JSON.parse(rawBody);
    } catch {
      return json({ error: "Invalid request body." }, 400);
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return json({ error: "Invalid request body." }, 400);
    }

    const { action, code, productIds } = body as {
      action?: unknown;
      code?: unknown;
      productIds?: unknown;
    };

    if (action === "create") {
      const ids = productIds === undefined ? [] : productIds;

      if (!validProductIds(ids)) {
        return json({ error: "Invalid product list." }, 400);
      }

      const verifiedIds = await publishedProductIds(ids);
      const syncCode = randomBytes(24).toString("base64url");
      const { error } = await supabaseAdmin
        .from("wishlist_syncs")
        .insert({
          token_hash: hashCode(syncCode),
          product_ids: verifiedIds,
        });

      if (error) throw error;

      return json({ code: syncCode });
    }

    if (
      typeof code !== "string" ||
      code.length < 20 ||
      code.length > 100
    ) {
      return json({ error: "Invalid sync code." }, 400);
    }

    const tokenHash = hashCode(code);

    if (action === "get") {
      const { data, error } = await supabaseAdmin
        .from("wishlist_syncs")
        .select("product_ids")
        .eq("token_hash", tokenHash)
        .maybeSingle();

      if (error) throw error;
      if (!data) return json({ error: "Invalid sync code." }, 404);

      const ids = Array.isArray(data.product_ids)
        ? data.product_ids.filter(
            (id: unknown) => typeof id === "string" && UUID_PATTERN.test(id)
          )
        : [];

      if (ids.length === 0) return json({ products: [] });

      const { data: products, error: productsError } = await supabaseAdmin
        .from("products")
        .select("id, name, slug, price, currency, image_path")
        .eq("status", "published")
        .in("id", ids);

      if (productsError) throw productsError;

      return json({ products: products ?? [] });
    }

    if (action === "save") {
      if (!validProductIds(productIds)) {
        return json({ error: "Invalid product list." }, 400);
      }

      const verifiedIds = await publishedProductIds(productIds);

      const { data, error } = await supabaseAdmin
        .from("wishlist_syncs")
        .update({
          product_ids: verifiedIds,
          updated_at: new Date().toISOString(),
        })
        .eq("token_hash", tokenHash)
        .select("id")
        .maybeSingle();

      if (error) throw error;
      if (!data) return json({ error: "Invalid sync code." }, 404);

      return json({ success: true });
    }

    return json({ error: "Invalid action." }, 400);
  } catch (error) {
    console.error("Wishlist sync error:", error);

    return json(
      { error: "Unable to sync Wishlist right now." },
      500
    );
  }
}
