import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";

const VERIFIABLE_METHODS = ["bank_transfer", "mtn_mobile_money"];
const VERIFIABLE_STATUSES = ["awaiting_verification", "pending"];

export async function POST(request: Request) {
  let paymentId: string | null = null;
  let paymentWasInserted = false;
  let paymentWasUpdated = false;

  let previousPayment: {
    status: string;
    verified_by: string | null;
    verified_at: string | null;
  } | null = null;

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

    const { data: existingPayment, error: paymentFetchError } =
      await supabaseAdmin
        .from("payments")
        .select(
          "id, payment_method_code, status, verified_by, verified_at"
        )
        .eq("order_id", orderId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

    if (paymentFetchError) {
      return NextResponse.json(
        { error: "Unable to retrieve payment record." },
        { status: 500 }
      );
    }

    if (
      existingPayment &&
      existingPayment.payment_method_code?.trim().toLowerCase() !==
        paymentMethod
    ) {
      return NextResponse.json(
        { error: "The payment method does not match the order." },
        { status: 409 }
      );
    }

    if (
      existingPayment &&
      existingPayment.status === "successful" &&
      order.payment_status === "paid"
    ) {
      return NextResponse.json({
        success: true,
        alreadyVerified: true,
        message: "This payment has already been verified.",
      });
    }

    if (existingPayment) {
      if (existingPayment.status === "successful") {
        // Keep the original verification details.
        paymentId = existingPayment.id;
      } else {
        if (!VERIFIABLE_STATUSES.includes(existingPayment.status)) {
          return NextResponse.json(
            {
              error:
                "This payment is not awaiting verification and cannot be verified.",
            },
            { status: 409 }
          );
        }

        paymentId = existingPayment.id;

        previousPayment = {
          status: existingPayment.status,
          verified_by: existingPayment.verified_by,
          verified_at: existingPayment.verified_at,
        };

        const { data: updatedPayment, error: paymentUpdateError } =
          await supabaseAdmin
            .from("payments")
            .update({
              status: "successful",
              verified_by: user.id,
              verified_at: new Date().toISOString(),
            })
            .eq("id", paymentId)
            .in("status", VERIFIABLE_STATUSES)
            .select("id")
            .maybeSingle();

        if (paymentUpdateError) {
          return NextResponse.json(
            { error: "Unable to update payment verification record." },
            { status: 500 }
          );
        }

        if (updatedPayment) {
          paymentWasUpdated = true;
        } else {
          // Another request may have verified it first.
          const { data: latestPayment, error: latestPaymentError } =
            await supabaseAdmin
              .from("payments")
              .select("status")
              .eq("id", paymentId)
              .maybeSingle();

          if (latestPaymentError || latestPayment?.status !== "successful") {
            return NextResponse.json(
              {
                error:
                  "The payment changed before verification could be completed. Refresh and try again.",
              },
              { status: 409 }
            );
          }

          // Do not overwrite verified_by or verified_at.
          previousPayment = null;
        }
      }
    } else {
      const { data: newPayment, error: paymentInsertError } =
        await supabaseAdmin
          .from("payments")
          .insert({
            order_id: orderId,
            payment_method_code: paymentMethod,
            provider_reference: order.payment_reference ?? null,
            amount: order.total,
            currency: order.currency || "SSP",
            status: "successful",
            verified_by: user.id,
            verified_at: new Date().toISOString(),
          })
          .select("id")
          .single();

      if (paymentInsertError || !newPayment) {
        return NextResponse.json(
          { error: "Unable to create payment verification record." },
          { status: 500 }
        );
      }

      paymentId = newPayment.id;
      paymentWasInserted = true;
    }

    if (order.payment_status !== "paid") {
      const { error: orderUpdateError } = await supabaseAdmin
        .from("orders")
        .update({ payment_status: "paid" })
        .eq("id", orderId);

      if (orderUpdateError) {
        if (paymentWasInserted && paymentId) {
          await supabaseAdmin
            .from("payments")
            .delete()
            .eq("id", paymentId);
        } else if (
          paymentWasUpdated &&
          paymentId &&
          previousPayment
        ) {
          await supabaseAdmin
            .from("payments")
            .update(previousPayment)
            .eq("id", paymentId)
            .eq("status", "successful");
        }

        return NextResponse.json(
          { error: "Unable to update order payment status." },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({
      success: true,
      message:
        order.payment_status === "paid"
          ? "Payment verification records synchronized."
          : "Payment successfully verified.",
    });
  } catch {
    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}
