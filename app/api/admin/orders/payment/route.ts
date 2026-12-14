import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";

const VERIFIABLE_METHODS = ["bank_transfer", "mtn_mobile_money"];

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    const { data: isAdmin, error: adminError } =
      await supabase.rpc("is_active_admin");

    if (adminError || !isAdmin) {
      return NextResponse.json(
        { error: "Administrator access required." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { orderId } = body;

    if (
      typeof orderId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        orderId
      )
    ) {
      return NextResponse.json(
        { error: "Invalid order ID." },
        { status: 400 }
      );
    }

    const { data: order, error: fetchError } = await supabaseAdmin
      .from("orders")
      .select(
        "id, payment_status, payment_method, payment_reference, total, currency"
      )
      .eq("id", orderId)
      .maybeSingle();

    if (fetchError || !order) {
      return NextResponse.json(
        { error: "Order not found." },
        { status: 404 }
      );
    }

    const paymentMethod =
      typeof order.payment_method === "string"
        ? order.payment_method.trim().toLowerCase()
        : "";

    if (paymentMethod === "cash_on_delivery") {
      return NextResponse.json(
        {
          error:
            "Cash-on-delivery orders cannot be verified through this payment action.",
        },
        { status: 409 }
      );
    }

    if (!VERIFIABLE_METHODS.includes(paymentMethod)) {
      return NextResponse.json(
        { error: "This payment method cannot be verified here." },
        { status: 409 }
      );
    }

    const { data: verificationResult, error: verificationError } =
      await supabaseAdmin.rpc("verify_order_payment", {
        p_order_id: orderId,
        p_payment_method: paymentMethod,
        p_admin_id: user.id,
      });

    if (verificationError) {
      console.error(
        "[PAYMENT VERIFICATION] Transaction failed:",
        verificationError.message
      );

      const message = verificationError.message || "";
      const isConflict = [
        "Order not found.",
        "The payment method does not match the order.",
        "The payment method does not match the payment record.",
        "This payment is not awaiting verification and cannot be verified.",
        "This payment method cannot be verified.",
      ].some((knownError) => message.includes(knownError));

      return NextResponse.json(
        {
          error: isConflict
            ? message
            : "Unable to complete payment verification. No changes were committed.",
        },
        { status: isConflict ? 409 : 500 }
      );
    }

    return NextResponse.json({
      success: true,
      alreadyVerified: verificationResult?.alreadyVerified === true,
      message: verificationResult?.alreadyVerified
        ? "This payment has already been verified."
        : "Payment successfully verified.",
    });

  } catch {
    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}
