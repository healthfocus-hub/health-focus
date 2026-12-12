import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createSupabaseServerClient();

    const { data: isAdmin, error: adminError } =
      await supabase.rpc("is_active_admin");

    if (adminError || !isAdmin) {
      return NextResponse.json(
        { error: "You are not authorized to update products." },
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
      ingredients,
      directions_for_use,
      precautions,
      manufacturer,
      faqs,
      image_path,
      is_featured,
      is_new,
      status,
      track_inventory,
      stock_quantity,
      low_stock_threshold,
      seo_title,
      seo_description,
      image_alt_text,
    } = body;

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

    const seoFields = [
      { value: seo_title, max: 70, label: "SEO title" },
      { value: seo_description, max: 160, label: "SEO description" },
      { value: image_alt_text, max: 250, label: "Image alt text" },
    ];

    for (const field of seoFields) {
      if (
        field.value !== undefined &&
        field.value !== null &&
        typeof field.value !== "string"
      ) {
        return NextResponse.json(
          { error: `Invalid ${field.label}.` },
          { status: 400 }
        );
      }

      if (
        typeof field.value === "string" &&
        field.value.trim().length > field.max
      ) {
        return NextResponse.json(
          {
            error: `${field.label} must be ${field.max} characters or fewer.`,
          },
          { status: 400 }
        );
      }
    }

    const trustTextFields = [
      { value: ingredients, label: "Ingredients" },
      { value: directions_for_use, label: "Directions for use" },
      { value: precautions, label: "Precautions" },
      { value: manufacturer, label: "Manufacturer", max: 300 },
    ];

    for (const field of trustTextFields) {
      if (field.value != null && typeof field.value !== "string") {
        return NextResponse.json(
          { error: `Invalid ${field.label}.` },
          { status: 400 }
        );
      }
      if (typeof field.value === "string" &&
          field.value.trim().length > (field.max ?? 10000)) {
        return NextResponse.json(
          { error: `${field.label} is too long.` },
          { status: 400 }
        );
      }
    }

    if (!Array.isArray(faqs) || faqs.length > 30 ||
        faqs.some((faq) =>
          !faq || typeof faq.question !== "string" ||
          typeof faq.answer !== "string" ||
          faq.question.length > 300 || faq.answer.length > 3000
        )) {
      return NextResponse.json(
        { error: "Please check the product FAQs." },
        { status: 400 }
      );
    }

    const cleanFaqs = faqs
      .filter((faq) => faq.question.trim() && faq.answer.trim())
      .map((faq) => ({
        question: faq.question.trim(),
        answer: faq.answer.trim(),
      }));

    const cleanSeoValue = (value: unknown) =>
      typeof value === "string" && value.trim()
        ? value.trim()
        : null;

    const { data, error } = await supabase
      .from("products")
      .update({
        name: name.trim(),
        slug: slug.trim(),
        category_id,
        price: Number(price),
        currency,
        description: description || "",
        ingredients: typeof ingredients === "string" ? ingredients.trim() || null : null,
        directions_for_use: typeof directions_for_use === "string" ? directions_for_use.trim() || null : null,
        precautions: typeof precautions === "string" ? precautions.trim() || null : null,
        manufacturer: typeof manufacturer === "string" ? manufacturer.trim() || null : null,
        faqs: cleanFaqs,
        image_path: image_path || null,
        is_featured: Boolean(is_featured),
        is_new: Boolean(is_new),
        status,
        track_inventory,
        stock_quantity: Number(stock_quantity),
        low_stock_threshold: Number(low_stock_threshold),
        seo_title: cleanSeoValue(seo_title),
        seo_description: cleanSeoValue(seo_description),
        image_alt_text: cleanSeoValue(image_alt_text),
      })
      .eq("id", id)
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
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: "Something went wrong while updating the product." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createSupabaseServerClient();

    const { data: isAdmin, error: adminError } =
      await supabase.rpc("is_active_admin");

    if (adminError || !isAdmin) {
      return NextResponse.json(
        { error: "You are not authorized to delete products." },
        { status: 403 }
      );
    }

    const { error } = await supabase
      .from("products")
      .delete()
      .eq("id", id);

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { success: true },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: "Something went wrong while deleting the product." },
      { status: 500 }
    );
  }
}
