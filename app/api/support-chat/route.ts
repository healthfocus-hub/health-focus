import { NextResponse } from "next/server";
import { createHash, randomBytes } from "crypto";
import { supabaseAdmin } from "@/lib/supabase-admin";


const TOKEN_HEADER = "x-support-chat-token";

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function validToken(token: unknown): token is string {
  return typeof token === "string" && /^[a-f0-9]{64}$/.test(token);
}

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const action = body?.action;

    if (action === "start") {
      const token = randomBytes(32).toString("hex");

      const { data, error } = await supabaseAdmin
        .from("support_conversations")
        .insert({ token_hash: hashToken(token) })
        .select("id")
        .single();

      if (error || !data) {
        return jsonError("Unable to start support chat.", 500);
      }

      return NextResponse.json({
        conversationId: data.id,
        token,
        messages: [],
      });
    }

    const token = request.headers.get(TOKEN_HEADER);

    if (!validToken(token)) {
      return jsonError("Invalid chat token.", 401);
    }

    const tokenHash = hashToken(token);

    const { data: conversation, error: conversationError } =
      await supabaseAdmin
        .from("support_conversations")
        .select("id,status")
        .eq("token_hash", tokenHash)
        .maybeSingle();

    if (conversationError || !conversation) {
      return jsonError("Chat not found.", 404);
    }

    if (action === "send") {
      const message =
        typeof body?.message === "string" ? body.message.trim() : "";

      if (!message || message.length > 2000) {
        return jsonError("Message must be between 1 and 2000 characters.", 400);
      }

      if (conversation.status !== "open") {
        return jsonError("This chat is closed.", 403);
      }

      const { data, error } = await supabaseAdmin
        .from("support_messages")
        .insert({
          conversation_id: conversation.id,
          sender: "customer",
          body: message,
        })
        .select("id,sender,body,created_at")
        .single();

      if (error || !data) {
        return jsonError("Unable to send message.", 500);
      }

      await supabaseAdmin
        .from("support_conversations")
        .update({ updated_at: new Date().toISOString(), last_message_at: new Date().toISOString() })
        .eq("id", conversation.id);

      return NextResponse.json({ message: data });
    }

    if (action === "messages") {
      const { data, error } = await supabaseAdmin
        .from("support_messages")
        .select("id,sender,body,created_at")
        .eq("conversation_id", conversation.id)
        .order("created_at", { ascending: true })
        .limit(200);

      if (error) {
        return jsonError("Unable to load messages.", 500);
      }

      return NextResponse.json({
        conversationId: conversation.id,
        status: conversation.status,
        messages: data ?? [],
      });
    }

    return jsonError("Unknown action.", 400);
  } catch {
    return jsonError("Unexpected server error.", 500);
  }
}
