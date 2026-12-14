import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";

const EVENT_TYPES = [
  "order_created",
  "payment_submitted",
  "low_stock",
  "out_of_stock",
  "video_comment",
  "expiry_warning",
  "expired_stock",
] as const;

async function authorizeAdmin() {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      user: null,
      response: NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 }
      ),
    };
  }

  const { data: isAdmin, error } =
    await supabase.rpc("is_active_admin");

  if (error || isAdmin !== true) {
    return {
      user: null,
      response: NextResponse.json(
        { error: "Administrator access required." },
        { status: 403 }
      ),
    };
  }

  return { user, response: null };
}

const DEFAULT_PREFERENCES = EVENT_TYPES.map((event_type) => ({
  event_type,
  in_dashboard_enabled: true,
  phone_push_enabled: true,
}));

// GET: Load notification preferences.
export async function GET() {
  try {
    const auth = await authorizeAdmin();

    if (!auth.user) return auth.response!;

    const userId = auth.user.id;

    const { data, error } = await supabaseAdmin
      .from("admin_notification_preferences")
      .select("event_type, in_dashboard_enabled, phone_push_enabled")
      .eq("admin_user_id", userId);

    if (error) throw error;

    const saved = data ?? [];

    const preferences = DEFAULT_PREFERENCES.map((defaultItem) => {
      const existing = saved.find(
        (item) => item.event_type === defaultItem.event_type
      );

      return existing ?? defaultItem;
    });

    return NextResponse.json(
      { preferences },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[ADMIN NOTIFICATION PREFERENCES] GET:", error);

    return NextResponse.json(
      { error: "Unable to load notification preferences." },
      { status: 500 }
    );
  }
}

// PUT: Update one event's notification preferences.
export async function PUT(request: Request) {
  try {
    const auth = await authorizeAdmin();

    if (!auth.user) return auth.response!;

    const body = await request.json();

    const {
      event_type,
      in_dashboard_enabled,
      phone_push_enabled,
    } = body;

    if (
      !EVENT_TYPES.includes(event_type) ||
      typeof in_dashboard_enabled !== "boolean" ||
      typeof phone_push_enabled !== "boolean"
    ) {
      return NextResponse.json(
        { error: "Invalid notification preference values." },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("admin_notification_preferences")
      .upsert(
        {
          admin_user_id: auth.user.id,
          event_type,
          in_dashboard_enabled,
          phone_push_enabled,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "admin_user_id,event_type" }
      )
      .select(
        "event_type, in_dashboard_enabled, phone_push_enabled"
      )
      .single();

    if (error) throw error;

    return NextResponse.json({
      success: true,
      preference: data,
    });
  } catch (error) {
    console.error("[ADMIN NOTIFICATION PREFERENCES] PUT:", error);

    return NextResponse.json(
      { error: "Unable to save notification preferences." },
      { status: 500 }
    );
  }
}
