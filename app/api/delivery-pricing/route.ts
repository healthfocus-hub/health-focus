import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

const defaults = {
  juba_fee_usd: 2,
  outside_juba_fee_usd: 5,
  free_delivery_threshold_usd: 150,
  exchange_rate_usd_to_ssp: 0,
};

export async function GET() {
  try {
    const { data, error } = await supabaseAdmin
      .from("store_settings")
      .select("setting_value, updated_at")
      .eq("setting_key", "delivery_pricing")
      .maybeSingle();

    if (error) throw error;

    return NextResponse.json(
      {
        settings: { ...defaults, ...(data?.setting_value ?? {}) },
        updatedAt: data?.updated_at ?? null,
      },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (error) {
    console.error("Public delivery pricing error:", error);
    return NextResponse.json(
      { error: "Unable to load delivery pricing." },
      { status: 500 }
    );
  }
}
