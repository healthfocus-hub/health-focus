import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";

const PLATFORMS = [
  "facebook",
  "instagram",
  "tiktok",
  "youtube",
  "x",
  "whatsapp",
] as const;

async function authorizeAdmin() {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return false;

  const { data: profile } = await supabase
    .from("admin_profiles")
    .select("role, is_active")
    .eq("user_id", user.id)
    .maybeSingle();

  return (
    profile?.is_active === true &&
    (profile?.role === "owner" || profile?.role === "admin")
  );
}

export async function GET() {
  try {
    if (!(await authorizeAdmin())) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("social_media_settings")
      .select("*")
      .eq("id", "default")
      .single();

    if (error) throw error;

    return NextResponse.json({ settings: data });
  } catch (error) {
    console.error("Social media settings load error:", error);

    return NextResponse.json(
      { error: "Unable to load social media settings." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    if (!(await authorizeAdmin())) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    const requestBody = await request.json();
    const body = requestBody?.settings ?? requestBody;

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { error: "Invalid social media settings." },
        { status: 400 }
      );
    }

    const settings: Record<string, string | boolean | null> = {
      id: "default",
    };

    for (const platform of PLATFORMS) {
      const urlField = `${platform}_url`;
      const enabledField = `${platform}_enabled`;
      const value = body[urlField];

      if (
        value !== undefined &&
        value !== null &&
        (typeof value !== "string" || value.length > 500)
      ) {
        return NextResponse.json(
          { error: `Invalid ${urlField}.` },
          { status: 400 }
        );
      }

      if (typeof body[enabledField] !== "boolean") {
        return NextResponse.json(
          { error: `Invalid ${enabledField}.` },
          { status: 400 }
        );
      }

      const url = typeof value === "string" ? value.trim() : "";

      if (url) {
        try {
          const parsed = new URL(url);

          if (parsed.protocol !== "https:") {
            throw new Error("HTTPS required");
          }
        } catch {
          return NextResponse.json(
            { error: `Enter a valid HTTPS link for ${platform}.` },
            { status: 400 }
          );
        }
      }

      if (body[enabledField] && !url) {
        return NextResponse.json(
          { error: `Enter a ${platform} link before enabling it.` },
          { status: 400 }
        );
      }

      settings[urlField] = url || null;
      settings[enabledField] = body[enabledField];
    }

    if (typeof body.support_chat_enabled !== "boolean") {
      return NextResponse.json(
        { error: "Invalid support_chat_enabled setting." },
        { status: 400 }
      );
    }

    settings.support_chat_enabled = body.support_chat_enabled;
    settings.updated_at = new Date().toISOString();

    const { data, error } = await supabaseAdmin
      .from("social_media_settings")
      .upsert(settings, { onConflict: "id" })
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({
      success: true,
      settings: data,
      message: "Social media settings saved successfully.",
    });
  } catch (error) {
    console.error("Social media settings save error:", error);

    return NextResponse.json(
      { error: "Unable to save social media settings." },
      { status: 500 }
    );
  }
}
