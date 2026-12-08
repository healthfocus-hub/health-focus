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

const defaultSettings = {
  layout: "traditional",
  video_feed_enabled: false,
  hero_slider_enabled: true,
  featured_products_enabled: true,
  new_arrivals_enabled: true,
};

export async function GET() {
  try {
    const user = await authorizeAdmin();

    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("store_settings")
      .select("setting_value")
      .eq("setting_key", "homepage_display")
      .maybeSingle();

    if (error) throw error;

    return NextResponse.json({
      settings: data?.setting_value ?? defaultSettings,
    });
  } catch (error) {
    console.error("Homepage settings load error:", error);

    return NextResponse.json(
      { error: "Unable to load homepage settings." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const user = await authorizeAdmin();

    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const validLayouts = ["traditional", "video_feed", "custom"];

    if (!validLayouts.includes(body.layout)) {
      return NextResponse.json(
        { error: "Invalid homepage layout." },
        { status: 400 }
      );
    }

    const booleanFields = [
      "video_feed_enabled",
      "hero_slider_enabled",
      "featured_products_enabled",
      "new_arrivals_enabled",
    ];

    for (const field of booleanFields) {
      if (typeof body[field] !== "boolean") {
        return NextResponse.json(
          { error: `Invalid ${field}.` },
          { status: 400 }
        );
      }
    }

    const settings = {
      layout: body.layout,
      video_feed_enabled: body.video_feed_enabled,
      hero_slider_enabled: body.hero_slider_enabled,
      featured_products_enabled: body.featured_products_enabled,
      new_arrivals_enabled: body.new_arrivals_enabled,
    };

    const { data, error } = await supabaseAdmin
      .from("store_settings")
      .upsert(
        {
          setting_key: "homepage_display",
          setting_value: settings,
          is_public: true,
          updated_at: new Date().toISOString(),
          updated_by: user.id,
        },
        { onConflict: "setting_key" }
      )
      .select("setting_value")
      .single();

    if (error) throw error;

    return NextResponse.json({
      success: true,
      settings: data.setting_value,
      message: "Homepage settings saved successfully.",
    });
  } catch (error) {
    console.error("Homepage settings save error:", error);

    return NextResponse.json(
      { error: "Unable to save homepage settings." },
      { status: 500 }
    );
  }
}
