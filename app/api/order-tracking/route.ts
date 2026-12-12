import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";


function response(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
      Pragma: "no-cache",
    },
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const orderNumber =
      typeof body.orderNumber === "string"
        ? body.orderNumber.trim().toUpperCase()
        : "";

    const phone =
      typeof body.phone === "string"
        ? body.phone.trim()
        : "";

    if (
      !orderNumber ||
      !phone ||
      orderNumber.length > 80 ||
      phone.length > 40
    ) {
      return response(
        { error: "Enter your order number and phone number." },
        400
      );
    }

    const { data: order, error: orderError } = await supabaseAdmin
      .from("orders")
      .select(
        "id, order_number, order_status, created_at, subtotal, delivery_fee, total, currency, delivery_area, delivery_location, exchange_rate_used"
      )
      .eq("order_number", orderNumber)
      .eq("customer_phone", phone)
      .maybeSingle();

    if (orderError) {
      console.error("[ORDER TRACKING] Lookup failed:", orderError.message);
      return response(
        { error: "Unable to check your order right now. Please try again." },
        500
      );
    }

    if (!order) {
      return response(
        {
          error:
            "We couldn't find an order matching those details. Check your order number and phone number.",
        },
        404
      );
    }

    const { data: history, error: historyError } = await supabaseAdmin
      .from("order_status_history")
      .select("old_status, new_status, created_at")
      .eq("order_id", order.id)
      .order("created_at", { ascending: true })
      .limit(50);

    if (historyError) {
      console.error(
        "[ORDER TRACKING] History lookup failed:",
        historyError.message
      );

      return response(
        { error: "Unable to load your order updates. Please try again." },
        500
      );
    }

    return response({
      order: {
        orderNumber: order.order_number,
        status: order.order_status,
        createdAt: order.created_at,
        subtotal: Number(order.subtotal ?? 0),
        deliveryFee: Number(order.delivery_fee ?? 0),
        total: Number(order.total ?? 0),
        currency: order.currency,
        deliveryArea: order.delivery_area,
        deliveryLocation: order.delivery_location,
        exchangeRateUsed:
          order.exchange_rate_used == null
            ? null
            : Number(order.exchange_rate_used),
      },
      history: (history ?? []).map((item) => ({
        oldStatus: item.old_status,
        newStatus: item.new_status,
        createdAt: item.created_at,
      })),
    });
  } catch (error) {
    console.error("[ORDER TRACKING] Unexpected error:", error);

    return response(
      { error: "Unable to check your order right now. Please try again." },
      500
    );
  }
}
