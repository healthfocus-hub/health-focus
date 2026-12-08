import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(
  request: Request,
  { params }: RouteContext
) {
  try {
    const { id } = await params;
    const supabase = await createSupabaseServerClient();

    const { data: isAdmin, error: adminError } = await supabase.rpc(
      "is_active_admin"
    );

    if (adminError || !isAdmin) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 403 }
      );
    }

    const body = await request.json();

    const name =
      typeof body.name === "string" ? body.name.trim() : "";

    const seoTitle =
      typeof body.seo_title === "string" ? body.seo_title.trim() : "";

    const seoDescription =
      typeof body.seo_description === "string"
        ? body.seo_description.trim()
        : "";

    if (!name || name.length > 60) {
      return NextResponse.json(
        { error: "Category name must be between 1 and 60 characters." },
        { status: 400 }
      );
    }

    if (seoTitle.length > 70) {
      return NextResponse.json(
        { error: "SEO title must not exceed 70 characters." },
        { status: 400 }
      );
    }

    if (seoDescription.length > 160) {
      return NextResponse.json(
        { error: "SEO description must not exceed 160 characters." },
        { status: 400 }
      );
    }

    const { data: category, error } = await supabase
      .from("categories")
      .update({
        name,
        seo_title: seoTitle || null,
        seo_description: seoDescription || null,
      })
      .eq("id", id)
      .select("id, name, seo_title, seo_description")
      .single();

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true, category });
  } catch {
    return NextResponse.json(
      { error: "Unable to update category." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: RouteContext
) {
  try {
    const { id } = await params;
    const supabase = await createSupabaseServerClient();

    const { data: isAdmin, error: adminError } = await supabase.rpc(
      "is_active_admin"
    );

    if (adminError || !isAdmin) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 403 }
      );
    }

    const { data: products, error: productsError } = await supabase
      .from("products")
      .select("id")
      .eq("category_id", id)
      .limit(1);

    if (productsError) {
      return NextResponse.json(
        { error: productsError.message },
        { status: 400 }
      );
    }

    if (products && products.length > 0) {
      return NextResponse.json(
        {
          error:
            "Move or remove products before deleting this category.",
        },
        { status: 400 }
      );
    }

    const { error } = await supabase
      .from("categories")
      .delete()
      .eq("id", id);

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Unable to delete category." },
      { status: 500 }
    );
  }
}
