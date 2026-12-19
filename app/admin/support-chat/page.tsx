"use client";

import { useCallback, useEffect, useState } from "react";

type Conversation = {
  id: string;
  status: "open" | "closed";
  created_at: string;
  updated_at: string;
  last_message_at: string;
  latest_customer_message_at: string | null;
  admin_last_read_at: string | null;
  unread_count: number;
  latest_message: {
    body: string;
    sender: "customer" | "admin";
    created_at: string;
  } | null;
};

type Message = {
  id: string;
  sender: "customer" | "admin";
  body: string;
  created_at: string;
};

export default function AdminSupportChatPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  function markConversationRead(conversation: Conversation) {
    fetch("/api/admin/support-chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "mark_read",
        conversationId: conversation.id,
      }),
    }).then(() => loadConversations());
  }

  function isUnread(conversation: Conversation) {
    return (conversation.unread_count ?? 0) > 0;
  }

  const loadConversations = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/support-chat");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.details ? `${data.error}: ${data.details}` : (data.error || "Unable to load conversations."));
      }

      setConversations(data.conversations ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load inbox.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMessages = useCallback(async (conversationId: string) => {
    if (!conversationId) return;

    try {
      const response = await fetch("/api/admin/support-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "messages",
          conversationId,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to load messages.");
      }

      setMessages((data.messages ?? []).filter(
        (message: Message, index: number, all: Message[]) =>
          all.findIndex((item: Message) => item.id === message.id) === index
      ));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load messages.");
    }
  }, []);

  useEffect(() => {
    loadConversations();
    const interval = window.setInterval(loadConversations, 15000);
    return () => window.clearInterval(interval);
  }, [loadConversations]);

  useEffect(() => {
    if (!selected) return;

    loadMessages(selected);
    const interval = window.setInterval(() => loadMessages(selected), 10000);
    return () => window.clearInterval(interval);
  }, [selected, loadMessages]);

  async function reply(event: React.FormEvent) {
    event.preventDefault();

    const message = draft.trim();

    if (!message || !selected || sending) return;

    setSending(true);
    setError("");

    try {
      const response = await fetch("/api/admin/support-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reply",
          conversationId: selected,
          message,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to send reply.");
      }

      setMessages((previous) => [...previous, data.message]);
      setDraft("");
      loadConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to send reply.");
    } finally {
      setSending(false);
    }
  }

  async function closeConversation() {
    if (!selected) return;

    const response = await fetch("/api/admin/support-chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "close",
        conversationId: selected,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      setError(data.error || "Unable to close conversation.");
      return;
    }

    loadConversations();
  }

  const current = conversations.find((item) => item.id === selected);

  return (
    <main className={`flex ${selected ? "h-[calc(100dvh-135px)] sm:h-[calc(100dvh-100px)]" : "h-fit lg:h-[calc(100dvh-100px)]"} min-h-[100dvh] flex-col overflow-hidden bg-[#F7F4EC] p-3 pb-0 sm:min-h-0 sm:p-5`}>
      <div className="mb-4 flex shrink-0 items-center justify-between">
        <div>
          <a href="/admin" className="mb-1 inline-flex items-center gap-1 text-xs text-gray-500 hover:text-[#167C78]">
            ← Dashboard
          </a>
          <h1 className="text-lg font-semibold text-[#111111]">Support Chat</h1>
        </div>
        <span className="text-xs text-gray-500">
          {conversations.length} conversations
        </span>
      </div>

      {error && (
        <div className="mb-3 shrink-0 border-l-2 border-red-500 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className={`grid ${selected ? "min-h-0 flex-1" : "h-fit lg:min-h-0 lg:flex-1"} overflow-hidden rounded-xl border border-[#E7E5DF] bg-white shadow-sm lg:grid-cols-[290px_minmax(0,1fr)]`}>
        <aside className={`${selected ? "hidden lg:flex" : "flex"} min-h-0 flex-col bg-white`}>
          <div className="flex h-[58px] shrink-0 items-center justify-between border-b border-gray-100 px-5">
            <h2 className="text-sm font-semibold text-[#111111]">Messages</h2>
            {conversations.some(isUnread) && (
              <span className="text-xs font-medium text-[#168D88]">
                {conversations.filter(isUnread).length} unread
              </span>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {loading && <p className="px-5 py-6 text-sm text-gray-500">Loading conversations...</p>}
            {!loading && conversations.length === 0 && (
              <p className="px-5 py-6 text-sm text-gray-500">No customer conversations yet.</p>
            )}

            {conversations.map((conversation) => (
              <button
                key={conversation.id}
                type="button"
                onClick={() => {
                  setSelected(conversation.id);
                  markConversationRead(conversation);
                  setError("");
                }}
                className={`relative flex w-full items-center gap-3 border-b border-gray-100 px-4 py-4 text-left transition ${
                  selected === conversation.id ? "bg-[#F0FAF9]" : "hover:bg-gray-50"
                }`}
              >
                {selected === conversation.id && (
                  <span className="absolute inset-y-0 left-0 w-[3px] bg-[#25BDB8]" />
                )}

                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E6F5F3] text-sm font-semibold text-[#168D88]">
                  C
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`truncate text-sm ${isUnread(conversation) ? "font-semibold text-[#111111]" : "font-medium text-gray-700"}`}>
                      Customer
                    </span>
                    <time className="shrink-0 text-[10px] text-gray-400">
                      {new Date(conversation.last_message_at).toLocaleDateString()}
                    </time>
                  </div>
                  <p className={`mt-1 truncate text-xs ${isUnread(conversation) ? "font-medium text-gray-700" : "text-gray-500"}`}>
                    {conversation.latest_message
                      ? `${conversation.latest_message.sender === "admin" ? "You: " : ""}${conversation.latest_message.body}`
                      : "Start of conversation"}
                  </p>
                  <div className="mt-1.5 flex items-center justify-between">
                    <span className={`text-[10px] ${conversation.status === "open" ? "text-[#168D88]" : "text-gray-400"}`}>
                      {conversation.status === "open" ? "Active conversation" : "Closed"}
                    </span>
                    {isUnread(conversation) && (
                      <span className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#25BDB8] px-1 text-[10px] font-semibold text-white">
                        {conversation.unread_count}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </aside>

        <section className={`${selected ? "flex" : "hidden lg:flex"} min-h-0 min-w-0 flex-col border-l border-gray-100 bg-white`}>
          {!selected ? (
            <div className="flex flex-1 flex-col items-center justify-center bg-[#F7F4EC] text-center">
              <div className="mb-3 text-[#25BDB8]">
                <svg viewBox="0 0 24 24" className="h-10 w-10" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.9-5.5a9 9 0 0 1-.9-4A8.5 8.5 0 0 1 12.5 3H13a8.5 8.5 0 0 1 8 8v.5Z" />
                </svg>
              </div>
              <p className="text-sm font-medium text-gray-700">Your customer messages</p>
              <p className="mt-1 text-xs text-gray-500">Choose a conversation to reply</p>
            </div>
          ) : (
            <>
              <header className="flex h-[62px] shrink-0 items-center justify-between gap-3 border-b border-gray-100 bg-white px-4 sm:px-5">
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    aria-label="Back to conversations"
                    className="lg:hidden text-lg text-gray-500 hover:text-[#168D88]"
                  >
                    ←
                  </button>
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-[#111111]">Customer</h2>
                    <p className="truncate text-xs text-gray-500">
                      Guest conversation · {selected.slice(0, 8)}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <span className={`hidden text-xs sm:inline ${current?.status === "open" ? "text-[#168D88]" : "text-gray-400"}`}>
                    {current?.status}
                  </span>
                  {current?.status === "open" && (
                    <button
                      type="button"
                      onClick={closeConversation}
                      className="rounded-full border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 transition hover:border-[#25BDB8] hover:text-[#168D88]"
                    >
                      Close chat
                    </button>
                  )}
                </div>
              </header>

              <div className="min-h-0 flex-1 overflow-y-auto bg-[#F7F4EC] px-4 py-5 sm:px-7">
                <div className="mx-auto flex max-w-3xl flex-col gap-3">
                  {messages.map((message) => {
                    const isAdmin = message.sender === "admin";
                    return (
                      <div key={message.id} className={`flex ${isAdmin ? "justify-end" : "justify-start"}`}>
                        <div className={`flex max-w-[85%] flex-col ${isAdmin ? "items-end" : "items-start"}`}>
                          <div className={`relative w-fit rounded-2xl px-3.5 py-2.5 text-sm leading-6 ${
                            isAdmin
                              ? "rounded-br-sm bg-[#25BDB8] text-white after:absolute after:bottom-0 after:right-[-7px] after:border-b-[8px] after:border-l-[8px] after:border-b-transparent after:border-l-[#25BDB8]"
                              : "rounded-bl-sm bg-white text-gray-800 shadow-sm after:absolute after:bottom-0 after:left-[-7px] after:border-b-[8px] after:border-r-[8px] after:border-b-transparent after:border-r-white"
                          }`}>
                            <p className="whitespace-pre-wrap break-words">{message.body}</p>
                          </div>
                          <time className={`mt-1 px-1 text-[10px] ${isAdmin ? "text-gray-500" : "text-gray-400"}`}>
                            {new Date(message.created_at).toLocaleString()}
                          </time>
                        </div>
                      </div>
                    );
                  })}
                  {messages.length === 0 && (
                    <p className="pt-8 text-center text-xs text-gray-500">Send a message to start the conversation.</p>
                  )}
                </div>
              </div>

              {current?.status === "open" ? (
                <form onSubmit={reply} className="flex shrink-0 items-end gap-2.5 border-t border-gray-200 bg-white p-3 sm:p-4">
                  <textarea
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    rows={1}
                    maxLength={2000}
                    placeholder="Write a message..."
                    aria-label="Write a support reply"
                    className="min-h-10 max-h-24 min-w-0 flex-1 resize-y rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#25BDB8]"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    className="shrink-0 self-end rounded-full bg-[#25BDB8] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1DA9A4] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {sending ? "..." : "Send"}
                  </button>
                </form>
              ) : (
                <p className="shrink-0 border-t border-gray-200 bg-white px-4 py-3 text-center text-xs text-gray-500">
                  This conversation is closed.
                </p>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
