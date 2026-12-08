import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";

async function authorizeAdmin() {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return false;

  const { data: profile } = await supabase
    .from("admin_profiles")
    .select("role, is_active")
    .eq("user_id", user.id)
    .maybeSingle();

  return (
    profile?.is_active === true &&
    (profile?.role === "owner" || profile?.role === "admin")
  );
}

export async function GET() {
  try {
    if (!(await authorizeAdmin())) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("payment_settings")
      .select("*")
      .eq("id", "default")
      .single();

    if (error) throw error;

    return NextResponse.json({ settings: data });
  } catch (error) {
    console.error("Payment settings load error:", error);

    return NextResponse.json(
      { error: "Unable to load payment settings." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    if (!(await authorizeAdmin())) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const textFields = [
      "bank_name",
      "bank_account_name",
      "bank_account_number",
      "bank_currency",
      "mtn_number",
      "mtn_account_name",
    ];

    for (const field of textFields) {
      if (
        body[field] !== undefined &&
        body[field] !== null &&
        (typeof body[field] !== "string" || body[field].length > 150)
      ) {
        return NextResponse.json(
          { error: `Invalid ${field}.` },
          { status: 400 }
        );
      }
    }

    const booleanFields = [
      "bank_transfer_enabled",
      "mtn_enabled",
      "cash_on_delivery_enabled",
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
      id: "default",
      bank_transfer_enabled: body.bank_transfer_enabled,
      bank_name: body.bank_name?.trim() || null,
      bank_account_name: body.bank_account_name?.trim() || null,
      bank_account_number: body.bank_account_number?.trim() || null,
      bank_currency: body.bank_currency?.trim() || "USD",
      mtn_enabled: body.mtn_enabled,
      mtn_number: body.mtn_number?.trim() || null,
      mtn_account_name: body.mtn_account_name?.trim() || null,
      cash_on_delivery_enabled: body.cash_on_delivery_enabled,
      updated_at: new Date().toISOString(),
    };

    if (
      settings.bank_transfer_enabled &&
      (!settings.bank_name ||
        !settings.bank_account_name ||
        !settings.bank_account_number)
    ) {
      return NextResponse.json(
        { error: "Complete the bank details before enabling bank transfer." },
        { status: 400 }
      );
    }

    if (
      settings.mtn_enabled &&
      (!settings.mtn_number || !settings.mtn_account_name)
    ) {
      return NextResponse.json(
        { error: "Complete the MTN details before enabling MTN Mobile Money." },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("payment_settings")
      .upsert(settings, { onConflict: "id" })
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({
      success: true,
      settings: data,
      message: "Payment settings saved successfully.",
    });
  } catch (error) {
    console.error("Payment settings save error:", error);

    return NextResponse.json(
      { error: "Unable to save payment settings." },
      { status: 500 }
    );
  }
}
