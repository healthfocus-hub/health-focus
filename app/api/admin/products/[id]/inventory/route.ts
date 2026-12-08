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
        "id, movement_type, quantity_change, reason, reference_type, reference_id, stock_before, stock_after, created_by, created_at"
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

    return NextResponse.json({ movements: data ?? [] });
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
      "receive_product_stock",
      {
        p_product_id: id,
        p_quantity: quantity,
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

      if (error.message.includes("INVALID_RESTOCK_QUANTITY")) {
        return NextResponse.json(
          { error: "The stock quantity is invalid." },
          { status: 400 }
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
      "adjust_product_stock",
      {
        p_product_id: id,
        p_quantity_change: quantityChange,
        p_reason: reason || "Manual stock adjustment",
        p_admin_id: auth.user.id,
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
