import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

export async function GET() {
  try {
    const { data, error } = await supabaseAdmin
      .from("payment_settings")
      .select(`
        bank_transfer_enabled,
        bank_name,
        bank_account_name,
        bank_account_number,
        bank_currency,
        mtn_enabled,
        mtn_number,
        mtn_account_name,
        cash_on_delivery_enabled
      `)
      .eq("id", "default")
      .single();

    if (error) throw error;

    return NextResponse.json({
      options: {
        bankTransfer: data.bank_transfer_enabled
          ? {
              enabled: true,
              bankName: data.bank_name,
              accountName: data.bank_account_name,
              accountNumber: data.bank_account_number,
              currency: data.bank_currency || "USD",
            }
          : null,
        mtn: data.mtn_enabled
          ? {
              enabled: true,
              number: data.mtn_number,
              accountName: data.mtn_account_name,
            }
          : null,
        cashOnDelivery: data.cash_on_delivery_enabled,
      },
    });
  } catch (error) {
    console.error("Payment options error:", error);

    return NextResponse.json(
      { error: "Unable to load payment options." },
      { status: 500 }
    );
  }
}
