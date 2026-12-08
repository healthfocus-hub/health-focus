import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();

    const { data: isAdmin, error: adminError } =
      await supabase.rpc("is_active_admin");

    if (adminError || !isAdmin) {
      return NextResponse.json(
        { error: "You are not authorized to create products." },
        { status: 403 }
      );
    }

    const body = await request.json();

    const {
      name,
      slug,
      category_id,
      price,
      currency,
      description,
      image_path,
      is_featured,
      is_new,
      status,
      seo_title,
      seo_description,
      image_alt_text,
    } = body;

    const track_inventory = body.track_inventory ?? false;
    const stock_quantity = body.stock_quantity ?? 0;
    const low_stock_threshold = body.low_stock_threshold ?? 5;

    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof slug !== "string" ||
      !slug.trim() ||
      typeof category_id !== "string" ||
      !category_id.trim() ||
      !Number.isFinite(Number(price)) ||
      Number(price) < 0
    ) {
      return NextResponse.json(
        { error: "Please complete all required fields correctly." },
        { status: 400 }
      );
    }

    if (!["USD", "SSP"].includes(currency)) {
      return NextResponse.json(
        { error: "Invalid currency." },
        { status: 400 }
      );
    }

    if (!["draft", "published"].includes(status)) {
      return NextResponse.json(
        { error: "Invalid product status." },
        { status: 400 }
      );
    }

    if (
      typeof track_inventory !== "boolean" ||
      !Number.isInteger(Number(stock_quantity)) ||
      Number(stock_quantity) < 0 ||
      !Number.isInteger(Number(low_stock_threshold)) ||
      Number(low_stock_threshold) < 0
    ) {
      return NextResponse.json(
        { error: "Please enter valid inventory settings." },
        { status: 400 }
      );
    }

    if (
      (seo_title != null &&
        (typeof seo_title !== "string" || seo_title.length > 70)) ||
      (seo_description != null &&
        (typeof seo_description !== "string" ||
          seo_description.length > 160)) ||
      (image_alt_text != null &&
        (typeof image_alt_text !== "string" ||
          image_alt_text.length > 250))
    ) {
      return NextResponse.json(
        { error: "Please check your SEO fields and character limits." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("products")
      .insert({
        name: name.trim(),
        slug: slug.trim(),
        category_id,
        price: Number(price),
        currency,
        description: description || "",
        image_path: image_path || null,
        is_featured: Boolean(is_featured),
        is_new: Boolean(is_new),
        status,
        track_inventory,
        stock_quantity: Number(stock_quantity),
        low_stock_threshold: Number(low_stock_threshold),
        seo_title:
          typeof seo_title === "string" ? seo_title.trim() || null : null,
        seo_description:
          typeof seo_description === "string"
            ? seo_description.trim() || null
            : null,
        image_alt_text:
          typeof image_alt_text === "string"
            ? image_alt_text.trim() || null
            : null,
      })
      .select("id, name, slug")
      .single();

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { success: true, product: data },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Something went wrong while creating the product." },
      { status: 500 }
    );
  }
}
