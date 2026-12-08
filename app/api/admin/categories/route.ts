import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export async function POST(request: Request) {
  try {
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

    const slug = name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    if (!slug) {
      return NextResponse.json(
        {
          error:
            "Please use a category name containing letters or numbers.",
        },
        { status: 400 }
      );
    }

    const { data: category, error } = await supabase
      .from("categories")
      .insert({
        name,
        slug,
        seo_title: seoTitle || null,
        seo_description: seoDescription || null,
      })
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
      { error: "Unable to create category." },
      { status: 500 }
    );
  }
}
