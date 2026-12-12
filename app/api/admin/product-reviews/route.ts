import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";

async function authorizeAdmin() {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("admin_profiles")
    .select("role, is_active")
    .eq("user_id", user.id)
    .maybeSingle();

  if (
    profile?.is_active !== true ||
    (profile.role !== "owner" && profile.role !== "admin")
  ) {
    return null;
  }

  return user;
}

export async function PATCH(request: Request) {
  try {
    const user = await authorizeAdmin();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const body = await request.json();
    const reviewId = String(body.reviewId ?? "");
    const status = String(body.status ?? "");

    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reviewId) ||
      !["approved", "rejected"].includes(status)
    ) {
      return NextResponse.json(
        { error: "Invalid review or moderation status." },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();

    const { data, error } = await supabaseAdmin
      .from("product_reviews")
      .update({
        status,
        moderated_at: now,
        moderated_by: user.id,
        updated_at: now,
      })
      .eq("id", reviewId)
      .select("id, status")
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return NextResponse.json(
        { error: "Review not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      review: data,
      message: status === "approved"
        ? "Review approved and published."
        : "Review rejected.",
    });
  } catch (error) {
    console.error("Product review moderation error:", error);
    return NextResponse.json(
      { error: "Unable to update this review." },
      { status: 500 }
    );
  }
}
