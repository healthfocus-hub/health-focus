import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

type Product = {
  id: string;
  name: string;
  slug: string;
  price: number;
  currency: string;
  image_path: string | null;
  image_alt_text?: string | null;
};

async function getLatestProducts(): Promise<Product[]> {
  const { data, error } = await supabaseAdmin
    .from("products")
    .select("id, name, slug, price, currency, image_path, image_alt_text")
    .order("created_at", { ascending: false })
    .limit(8);

  if (error) {
    console.error("Latest products fallback failed:", error);
    return [];
  }

  return (data || []) as Product[];
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // First, find products specifically selected for this video.
    const { data: relations, error: relationError } = await supabaseAdmin
      .from("video_related_products")
      .select("product_id, sort_order")
      .eq("video_id", id)
      .order("sort_order", { ascending: true });

    if (relationError) {
      console.error("Video product relations lookup failed:", relationError);

      return NextResponse.json({
        products: await getLatestProducts(),
        fallback: true,
      });
    }

    if (relations && relations.length > 0) {
      const productIds = relations.map((item) => item.product_id);

      const { data: products, error: productsError } = await supabaseAdmin
        .from("products")
        .select("id, name, slug, price, currency, image_path, image_alt_text")
        .in("id", productIds);

      if (!productsError && products) {
        const productMap = new Map(
          (products as Product[]).map((product) => [product.id, product])
        );

        const orderedProducts = relations
          .map((relation) => productMap.get(relation.product_id))
          .filter((product): product is Product => product !== undefined);

        if (orderedProducts.length > 0) {
          return NextResponse.json(
            { products: orderedProducts },
            { headers: { "Cache-Control": "no-store" } }
          );
        }
      } else {
        console.error("Linked products lookup failed:", productsError);
      }
    }

    // No linked products? Show the latest products instead.
    return NextResponse.json(
      {
        products: await getLatestProducts(),
        fallback: true,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Related products API error:", error);

    // Never let this optional panel break the video feed.
    return NextResponse.json(
      { products: [], fallback: true },
      { headers: { "Cache-Control": "no-store" } }
    );
  }
}
