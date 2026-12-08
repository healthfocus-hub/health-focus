import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";

const ALLOWED_STATUSES = [
  "pending_confirmation",
  "confirmed",
  "preparing",
  "out_for_delivery",
  "ready_for_pickup",
  "completed",
  "cancelled",
];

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
    const { orderId, newStatus } = body;
    const note =
      typeof body.note === "string" ? body.note.trim() : null;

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

    if (
      typeof newStatus !== "string" ||
      !ALLOWED_STATUSES.includes(newStatus)
    ) {
      return NextResponse.json(
        { error: "Invalid order status." },
        { status: 400 }
      );
    }

    if (note && note.length > 500) {
      return NextResponse.json(
        { error: "The status note cannot exceed 500 characters." },
        { status: 400 }
      );
    }

    // Cancellation keeps using the existing inventory-restoration
    // transaction. Do not replace this with a normal status update.
    if (newStatus === "cancelled") {
      const { data, error } = await supabase.rpc(
        "cancel_order_and_restore_inventory",
        {
          p_order_id: orderId,
          p_admin_id: user.id,
        }
      );

      if (error) {
        const message = error.message || "Unable to cancel order.";

        return NextResponse.json(
          { error: message },
          {
            status: message.includes("ORDER_NOT_FOUND") ? 404 : 500,
          }
        );
      }

      return NextResponse.json(
        data ?? { success: true }
      );
    }

    // Normal status changes and their history records are handled
    // together inside one database transaction.
    const rpc = supabase.rpc as unknown as (
      functionName: string,
      args: Record<string, unknown>
    ) => Promise<{
      data: unknown;
      error: { message: string } | null;
    }>;

    const { data, error } = await rpc(
      "update_order_status_with_history",
      {
        p_order_id: orderId,
        p_new_status: newStatus,
        p_note: note,
      }
    );

    if (error) {
      const message = error.message || "Unable to update order status.";

      const status =
        message.includes("Order not found") ? 404 :
        message.includes("Administrator access required") ? 403 :
        message.includes("Invalid order status") ||
        message.includes("Cancelled orders cannot be reopened")
          ? 400
          : 500;

      return NextResponse.json(
        { error: message },
        { status }
      );
    }

    return NextResponse.json(
      data ?? { success: true }
    );
  } catch {
    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}
