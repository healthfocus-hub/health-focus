import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";

const defaults = {
  juba_fee_usd: 2,
  outside_juba_fee_usd: 5,
  free_delivery_threshold_usd: 150,
  exchange_rate_usd_to_ssp: 0,
};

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

export async function GET() {
  try {
    const user = await authorizeAdmin();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const { data, error } = await supabaseAdmin
      .from("store_settings")
      .select("setting_value")
      .eq("setting_key", "delivery_pricing")
      .maybeSingle();

    if (error) throw error;

    return NextResponse.json({
      settings: { ...defaults, ...(data?.setting_value ?? {}) },
    });
  } catch (error) {
    console.error("Delivery settings load error:", error);
    return NextResponse.json(
      { error: "Unable to load delivery settings." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const user = await authorizeAdmin();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const body = await request.json();
    const rate = Number(body.exchange_rate_usd_to_ssp);

    if (
      !Number.isFinite(rate) ||
      rate <= 0 ||
      rate > 100000000
    ) {
      return NextResponse.json(
        { error: "Enter a valid positive Juba market exchange rate." },
        { status: 400 }
      );
    }

    const settings = {
      ...defaults,
      exchange_rate_usd_to_ssp: Math.round(rate * 10000) / 10000,
    };

    const { error } = await supabaseAdmin
      .from("store_settings")
      .upsert(
        {
          setting_key: "delivery_pricing",
          setting_value: settings,
          is_public: true,
          updated_at: new Date().toISOString(),
          updated_by: user.id,
        },
        { onConflict: "setting_key" }
      );

    if (error) throw error;

    return NextResponse.json({
      success: true,
      settings,
      message: "Delivery settings saved successfully.",
    });
  } catch (error) {
    console.error("Delivery settings save error:", error);
    return NextResponse.json(
      { error: "Unable to save delivery settings." },
      { status: 500 }
    );
  }
}
