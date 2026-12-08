import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

export async function GET() {
  const { data: videos, error: videosError } = await supabaseAdmin
    .from("videos")
    .select("id")
    .eq("status", "published")
    .eq("placement", "vertical_feed");

  if (videosError) {
    return NextResponse.json(
      { error: "Unable to load published videos." },
      { status: 500 }
    );
  }

  const videoIds = (videos || []).map((video) => video.id);

  if (!videoIds.length) {
    return NextResponse.json({ relatedProducts: {} });
  }

  const { data: relations, error: relationsError } = await supabaseAdmin
    .from("video_related_products")
    .select("video_id, product_id, sort_order")
    .in("video_id", videoIds)
    .order("sort_order", { ascending: true });

  if (relationsError) {
    return NextResponse.json(
      { error: "Unable to load related products." },
      { status: 500 }
    );
  }

  const relatedProducts: Record<string, string[]> = {};

  for (const relation of relations || []) {
    if (!relatedProducts[relation.video_id]) {
      relatedProducts[relation.video_id] = [];
    }

    relatedProducts[relation.video_id].push(relation.product_id);
  }

  return NextResponse.json(
    { relatedProducts },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
