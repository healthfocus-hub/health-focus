import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";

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

  const { data: isAdmin, error: adminError } =
    await supabase.rpc("is_active_admin");

  if (adminError || !isAdmin) {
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

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// GET: Load notifications and unread count.
export async function GET() {
  try {
    const auth = await authorizeAdmin();

    if (!auth.user) return auth.response!;

    const userId = auth.user.id;

    const [notificationsResult, unreadResult] = await Promise.all([
      supabaseAdmin
        .from("admin_notifications")
        .select("*")
        .eq("admin_user_id", userId)
        .order("created_at", { ascending: false })
        .limit(50),

      supabaseAdmin
        .from("admin_notifications")
        .select("id", { count: "exact", head: true })
        .eq("admin_user_id", userId)
        .is("read_at", null),
    ]);

    if (notificationsResult.error || unreadResult.error) {
      console.error(
        "[ADMIN NOTIFICATIONS] GET failed:",
        notificationsResult.error || unreadResult.error
      );

      return NextResponse.json(
        { error: "Unable to load notifications." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        notifications: notificationsResult.data ?? [],
        unreadCount: unreadResult.count ?? 0,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[ADMIN NOTIFICATIONS] GET error:", error);

    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}

// PATCH: Mark one notification read/unread or mark all as read.
export async function PATCH(request: Request) {
  try {
    const auth = await authorizeAdmin();

    if (!auth.user) return auth.response!;

    const body = await request.json();
    const { action, notificationId } = body;
    const userId = auth.user.id;

    if (action === "mark_all_read") {
      const { data, error } = await supabaseAdmin
        .from("admin_notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("admin_user_id", userId)
        .is("read_at", null)
        .select("id");

      if (error) throw error;

      return NextResponse.json({
        success: true,
        updatedCount: data?.length ?? 0,
      });
    }

    if (
      !["mark_read", "mark_unread"].includes(action) ||
      typeof notificationId !== "string" ||
      !UUID_PATTERN.test(notificationId)
    ) {
      return NextResponse.json(
        { error: "Invalid notification action or ID." },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("admin_notifications")
      .update({
        read_at:
          action === "mark_read" ? new Date().toISOString() : null,
      })
      .eq("id", notificationId)
      .eq("admin_user_id", userId)
      .select("id")
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return NextResponse.json(
        { error: "Notification not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[ADMIN NOTIFICATIONS] PATCH failed:", error);

    return NextResponse.json(
      { error: "Unable to update notification." },
      { status: 500 }
    );
  }
}

// DELETE: Delete one notification.
export async function DELETE(request: Request) {
  try {
    const auth = await authorizeAdmin();

    if (!auth.user) return auth.response!;

    const { searchParams } = new URL(request.url);
    const notificationId = searchParams.get("id");

    if (!notificationId || !UUID_PATTERN.test(notificationId)) {
      return NextResponse.json(
        { error: "A valid notification ID is required." },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("admin_notifications")
      .delete()
      .eq("id", notificationId)
      .eq("admin_user_id", auth.user.id)
      .select("id")
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return NextResponse.json(
        { error: "Notification not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[ADMIN NOTIFICATIONS] DELETE failed:", error);

    return NextResponse.json(
      { error: "Unable to delete notification." },
      { status: 500 }
    );
  }
}
