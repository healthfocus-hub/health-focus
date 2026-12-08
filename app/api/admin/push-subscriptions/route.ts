import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";

async function authorizeAdmin() {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { user: null, response: NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    ) };
  }

  const { data: isAdmin, error: adminError } =
    await supabase.rpc("is_active_admin");

  if (adminError || !isAdmin) {
    return { user: null, response: NextResponse.json(
      { error: "Forbidden" },
      { status: 403 }
    ) };
  }

  return { user, response: null };
}

export async function POST(request: Request) {
  const { user, response } = await authorizeAdmin();

  if (!user) return response;

  try {
    const body = await request.json();
    const endpoint = body?.endpoint;
    const p256dh = body?.keys?.p256dh;
    const auth_key = body?.keys?.auth;

    if (
      typeof endpoint !== "string" ||
      typeof p256dh !== "string" ||
      typeof auth_key !== "string" ||
      !endpoint.startsWith("https://")
    ) {
      return NextResponse.json(
        { error: "Invalid push subscription." },
        { status: 400 }
      );
    }

    const { error } = await supabaseAdmin
      .from("admin_push_subscriptions")
      .upsert(
        {
          admin_user_id: user.id,
          endpoint,
          p256dh,
          auth_key,
          user_agent: request.headers.get("user-agent"),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "endpoint" }
      );

    if (error) {
      console.error("Push subscription save failed:", error);
      return NextResponse.json(
        { error: "Could not save push subscription." },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Invalid request." },
      { status: 400 }
    );
  }
}

export async function DELETE(request: Request) {
  const { user, response } = await authorizeAdmin();

  if (!user) return response;

  try {
    const body = await request.json();
    const endpoint = body?.endpoint;

    if (typeof endpoint !== "string") {
      return NextResponse.json(
        { error: "Invalid subscription endpoint." },
        { status: 400 }
      );
    }

    const { error } = await supabaseAdmin
      .from("admin_push_subscriptions")
      .delete()
      .eq("admin_user_id", user.id)
      .eq("endpoint", endpoint);

    if (error) {
      console.error("Push subscription removal failed:", error);
      return NextResponse.json(
        { error: "Could not remove push subscription." },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Invalid request." },
      { status: 400 }
    );
  }
}
