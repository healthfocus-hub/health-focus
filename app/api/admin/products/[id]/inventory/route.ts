import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";

type RouteContext = {
  params: Promise<{ id: string }>;
};

const isValidUUID = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  );

async function authorizeAdmin() {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return {
      response: NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 }
      ),
    };
  }

  const { data: isAdmin, error: adminError } =
    await supabase.rpc("is_active_admin");

  if (adminError || !isAdmin) {
    return {
      response: NextResponse.json(
        { error: "You do not have permission to manage inventory." },
        { status: 403 }
      ),
    };
  }

  return { supabase, user };
}

export async function GET(
  _request: Request,
  { params }: RouteContext
) {
  try {
    const auth = await authorizeAdmin();

    if ("response" in auth) {
      return auth.response;
    }

    const { id } = await params;

    if (!isValidUUID(id)) {
      return NextResponse.json(
        { error: "Invalid product ID." },
        { status: 400 }
      );
    }

    const { data, error } = await auth.supabase
      .from("inventory_movements")
      .select(
        "id, movement_type, quantity_change, product_batch_id, reason, reference_type, reference_id, stock_before, stock_after, created_by, created_at"
      )
      .eq("product_id", id)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      console.error("Inventory history error:", error);
      return NextResponse.json(
        { error: "Unable to load inventory history." },
        { status: 500 }
      );
    }

    const { data: batches, error: batchesError } = await supabaseAdmin
      .from("product_batches")
      .select("id, batch_number, expiry_date, quantity_remaining, is_legacy, received_date")
      .eq("product_id", id)
      .order("expiry_date", { ascending: true, nullsFirst: false })
      .order("received_date", { ascending: true });

    if (batchesError) {
      console.error("Inventory batches error:", batchesError);
      return NextResponse.json(
        { error: "Unable to load product batches." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      movements: data ?? [],
      batches: batches ?? [],
    });
  } catch (error) {
    console.error("Inventory history request failed:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  { params }: RouteContext
) {
  try {
    const auth = await authorizeAdmin();

    if ("response" in auth) {
      return auth.response;
    }

    const { id } = await params;

    if (!isValidUUID(id)) {
      return NextResponse.json(
        { error: "Invalid product ID." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const quantity = Number(body.quantity);
    const reason =
      typeof body.reason === "string" ? body.reason.trim() : "";
    const batchNumber =
      typeof body.batchNumber === "string" ? body.batchNumber.trim() : "";
    const expiryDate =
      typeof body.expiryDate === "string" && body.expiryDate.trim()
        ? body.expiryDate.trim()
        : null;

    if (!batchNumber || batchNumber.length > 100) {
      return NextResponse.json(
        { error: "Enter a valid batch number (maximum 100 characters)." },
        { status: 400 }
      );
    }

    if (
      expiryDate &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(expiryDate) ||
        !Number.isFinite(Date.parse(`${expiryDate}T00:00:00Z`)) ||
        new Date(`${expiryDate}T00:00:00Z`).toISOString().slice(0, 10) !== expiryDate)
    ) {
      return NextResponse.json(
        { error: "Enter a valid expiry date." },
        { status: 400 }
      );
    }

    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 1000000
    ) {
      return NextResponse.json(
        { error: "Enter a valid stock quantity between 1 and 1,000,000." },
        { status: 400 }
      );
    }

    if (reason.length > 500) {
      return NextResponse.json(
        { error: "The reason must be 500 characters or fewer." },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin.rpc(
      "receive_product_batch",
      {
        p_product_id: id,
        p_batch_number: batchNumber,
        p_quantity: quantity,
        p_expiry_date: expiryDate,
        p_reason: reason || "Stock received",
        p_admin_id: auth.user.id,
      }
    );

    if (error) {
      console.error("Receive stock error:", error);

      if (
        error.message.includes("PRODUCT_NOT_FOUND_OR_INVENTORY_DISABLED")
      ) {
        return NextResponse.json(
          { error: "Product not found or inventory tracking is disabled." },
          { status: 400 }
        );
      }

      if (
        error.message.includes("INVALID_RESTOCK_QUANTITY") ||
        error.message.includes("INVALID_BATCH_NUMBER")
      ) {
        return NextResponse.json(
          { error: "The quantity or batch number is invalid." },
          { status: 400 }
        );
      }

      if (error.message.includes("BATCH_ALREADY_EXPIRED")) {
        return NextResponse.json(
          { error: "Stock from an already-expired batch cannot be received." },
          { status: 400 }
        );
      }

      if (error.message.includes("BATCH_EXPIRY_MISMATCH")) {
        return NextResponse.json(
          { error: "This batch number already exists with a different expiry date." },
          { status: 409 }
        );
      }

      if (error.message.includes("BATCH_STOCK_OUT_OF_SYNC")) {
        return NextResponse.json(
          { error: "Batch quantities do not match product stock. Please review inventory before receiving stock." },
          { status: 409 }
        );
      }

      return NextResponse.json(
        { error: "Unable to receive stock. Please try again." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Stock received successfully.",
      inventory: data,
    });
  } catch (error) {
    console.error("Receive stock request failed:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: RouteContext
) {
  try {
    const auth = await authorizeAdmin();

    if ("response" in auth) {
      return auth.response;
    }

    const { id } = await params;

    if (!isValidUUID(id)) {
      return NextResponse.json(
        { error: "Invalid product ID." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const quantityChange = Number(body.quantityChange);
    const reason =
      typeof body.reason === "string" ? body.reason.trim() : "";
    const batchId =
      typeof body.batchId === "string" && body.batchId.trim()
        ? body.batchId.trim()
        : null;

    if (batchId && !isValidUUID(batchId)) {
      return NextResponse.json(
        { error: "Invalid batch selection." },
        { status: 400 }
      );
    }

    if (
      !Number.isInteger(quantityChange) ||
      quantityChange === 0 ||
      Math.abs(quantityChange) > 1000000
    ) {
      return NextResponse.json(
        {
          error: "Enter a positive or negative adjustment between 1 and 1,000,000.",
        },
        { status: 400 }
      );
    }

    if (reason.length > 500) {
      return NextResponse.json(
        { error: "The reason must be 500 characters or fewer." },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin.rpc(
      "adjust_product_batch_stock",
      {
        p_product_id: id,
        p_quantity_change: quantityChange,
        p_reason: reason || "Manual stock adjustment",
        p_admin_id: auth.user.id,
        p_product_batch_id: batchId,
      }
    );

    if (error) {
      console.error("Stock adjustment error:", error);

      if (
        error.message.includes("PRODUCT_NOT_FOUND_OR_INVENTORY_DISABLED")
      ) {
        return NextResponse.json(
          { error: "Product not found or inventory tracking is disabled." },
          { status: 400 }
        );
      }

      if (error.message.includes("INSUFFICIENT_STOCK_FOR_ADJUSTMENT")) {
        return NextResponse.json(
          { error: "This adjustment would make stock negative." },
          { status: 400 }
        );
      }

      if (error.message.includes("INVALID_ADJUSTMENT_QUANTITY")) {
        return NextResponse.json(
          { error: "The adjustment quantity is invalid." },
          { status: 400 }
        );
      }

      if (error.message.includes("BATCH_NOT_FOUND")) {
        return NextResponse.json(
          { error: "The selected batch could not be found." },
          { status: 404 }
        );
      }

      if (error.message.includes("INSUFFICIENT_BATCH_STOCK")) {
        return NextResponse.json(
          { error: "The selected batch does not contain enough stock." },
          { status: 400 }
        );
      }

      if (error.message.includes("BATCH_ALREADY_EXPIRED")) {
        return NextResponse.json(
          { error: "You cannot add stock to an expired batch." },
          { status: 400 }
        );
      }

      if (error.message.includes("BATCH_STOCK_OUT_OF_SYNC")) {
        return NextResponse.json(
          { error: "Batch quantities do not match product stock. Please review inventory before adjusting stock." },
          { status: 409 }
        );
      }

      return NextResponse.json(
        { error: "Unable to adjust stock. Please try again." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Stock adjusted successfully.",
      inventory: data,
    });
  } catch (error) {
    console.error("Stock adjustment request failed:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}
