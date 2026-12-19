import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";


async function authorizeAdmin() {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { authorized: false as const, status: 401 };
  }

  const { data: isAdmin, error } = await supabase.rpc("is_active_admin");

  if (error || !isAdmin) {
    return { authorized: false as const, status: 403 };
  }

  return { authorized: true as const };
}

export async function GET() {
  try {
    const auth = await authorizeAdmin();

    if (!auth.authorized) {
      return NextResponse.json(
        { error: "Administrator access required." },
        { status: auth.status }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("support_conversations")
      .select("id,status,created_at,updated_at,last_message_at,admin_last_read_at")
      .order("last_message_at", { ascending: false })
      .limit(100);

    if (error) {
      return NextResponse.json(
        { error: "Unable to load conversations.", details: error.message },
        { status: 500 }
      );
    }

    const { data: customerMessages, error: messagesError } = await supabaseAdmin
      .from("support_messages")
      .select("conversation_id,created_at")
      .eq("sender", "customer")
      .order("created_at", { ascending: false })
      .limit(3000);

    if (messagesError) {
      return NextResponse.json(
        { error: "Unable to load unread message information.", details: messagesError.message },
        { status: 500 }
      );
    }

    const { data: latestMessages, error: latestMessagesError } =
      await supabaseAdmin
        .from("support_messages")
        .select("conversation_id,body,sender,created_at")
        .order("created_at", { ascending: false })
        .limit(3000);

    if (latestMessagesError) {
      return NextResponse.json(
        { error: "Unable to load conversation previews.", details: latestMessagesError.message },
        { status: 500 }
      );
    }

    const latestMessageByConversation = new Map<
      string,
      { body: string; sender: "customer" | "admin"; created_at: string }
    >();

    for (const message of latestMessages ?? []) {
      if (!latestMessageByConversation.has(message.conversation_id)) {
        latestMessageByConversation.set(message.conversation_id, {
          body: message.body,
          sender: message.sender,
          created_at: message.created_at,
        });
      }
    }

    const latestCustomerMessage = new Map<string, string>();

    for (const message of customerMessages ?? []) {
      if (!latestCustomerMessage.has(message.conversation_id)) {
        latestCustomerMessage.set(message.conversation_id, message.created_at);
      }
    }

    const conversations = (data ?? []).map((conversation) => {
      const latestCustomerAt =
        latestCustomerMessage.get(conversation.id) ?? null;

      const unreadCount = (customerMessages ?? []).filter(
        (message) =>
          message.conversation_id === conversation.id &&
          (!conversation.admin_last_read_at ||
            message.created_at > conversation.admin_last_read_at)
      ).length;

      return {
        ...conversation,
        latest_customer_message_at: latestCustomerAt,
        latest_message: latestMessageByConversation.get(conversation.id) ?? null,
        unread_count: unreadCount,
      };
    });

    return NextResponse.json({ conversations });
  } catch {
    return NextResponse.json(
      { error: "Unexpected server error." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await authorizeAdmin();

    if (!auth.authorized) {
      return NextResponse.json(
        { error: "Administrator access required." },
        { status: auth.status }
      );
    }

    const body = await request.json().catch(() => null);
    const conversationId = body?.conversationId;
    const action = body?.action;

    if (
      typeof conversationId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        conversationId
      )
    ) {
      return NextResponse.json(
        { error: "Invalid conversation ID." },
        { status: 400 }
      );
    }

    if (action === "mark_read") {
      const { error } = await supabaseAdmin
        .from("support_conversations")
        .update({ admin_last_read_at: new Date().toISOString() })
        .eq("id", conversationId);

      if (error) {
        return NextResponse.json(
          { error: "Unable to mark conversation as read." },
          { status: 500 }
        );
      }

      return NextResponse.json({ success: true });
    }


    if (action === "messages") {
      const { data, error } = await supabaseAdmin
        .from("support_messages")
        .select("id,sender,body,created_at")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true })
        .limit(300);

      if (error) {
        return NextResponse.json(
          { error: "Unable to load messages.", details: error.message },
          { status: 500 }
        );
      }

      return NextResponse.json({ messages: data ?? [] });
    }

    if (action === "reply") {
      const message =
        typeof body?.message === "string" ? body.message.trim() : "";

      if (!message || message.length > 2000) {
        return NextResponse.json(
          { error: "Message must be between 1 and 2000 characters." },
          { status: 400 }
        );
      }

      const { data: conversation, error: conversationError } =
        await supabaseAdmin
          .from("support_conversations")
          .select("id,status")
          .eq("id", conversationId)
          .maybeSingle();

      if (conversationError || !conversation) {
        return NextResponse.json(
          { error: "Conversation not found." },
          { status: 404 }
        );
      }

      if (conversation.status !== "open") {
        return NextResponse.json(
          { error: "This conversation is closed." },
          { status: 403 }
        );
      }

      const { data, error } = await supabaseAdmin
        .from("support_messages")
        .insert({
          conversation_id: conversationId,
          sender: "admin",
          body: message,
        })
        .select("id,sender,body,created_at")
        .single();

      if (error || !data) {
        return NextResponse.json(
          { error: "Unable to send reply." },
          { status: 500 }
        );
      }

      await supabaseAdmin
        .from("support_conversations")
        .update({
          updated_at: new Date().toISOString(),
          last_message_at: new Date().toISOString(),
        })
        .eq("id", conversationId);

      return NextResponse.json({ message: data });
    }

    if (action === "close") {
      const { error } = await supabaseAdmin
        .from("support_conversations")
        .update({ status: "closed" })
        .eq("id", conversationId);

      if (error) {
        return NextResponse.json(
          { error: "Unable to close conversation." },
          { status: 500 }
        );
      }

      return NextResponse.json({ success: true });
    }

    return NextResponse.json(
      { error: "Unknown action." },
      { status: 400 }
    );
  } catch {
    return NextResponse.json(
      { error: "Unexpected server error." },
      { status: 500 }
    );
  }
}
