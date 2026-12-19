"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

type Message = {
  id: string;
  sender: "customer" | "admin";
  body: string;
  created_at: string;
};

const TOKEN_KEY = "health-focus-support-token";

export default function SupportChat({
  supportChatEnabled = true,
}: {
  supportChatEnabled?: boolean;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!supportChatEnabled) return;

    function openSupportChat() {
      setOpen(true);
    }

    window.addEventListener("health-focus-open-support-chat", openSupportChat);
    return () => window.removeEventListener("health-focus-open-support-chat", openSupportChat);
  }, [supportChatEnabled]);

  useEffect(() => {
    const saved = localStorage.getItem(TOKEN_KEY);

    if (saved) {
      setToken(saved);
    }
  }, []);

  useEffect(() => {
    if (!open || !token) return;

    let cancelled = false;

    async function loadMessages() {
      setLoading(true);
      setError("");

      try {
        const response = await fetch("/api/support-chat", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-support-chat-token": token,
          },
          body: JSON.stringify({ action: "messages" }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to load chat.");
        }

        if (!cancelled) {
          setMessages((previous) => {
            const combined = [...previous, ...(data.messages ?? [])];
            const unique = new Map(combined.map((message) => [message.id, message]));
            return Array.from(unique.values()).sort(
              (a, b) =>
                new Date(a.created_at).getTime() -
                new Date(b.created_at).getTime()
            );
          });
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unable to load chat.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadMessages();

    const interval = window.setInterval(loadMessages, 10000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [open, token]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function startChat() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/support-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "start" }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to start chat.");
      }

      localStorage.setItem(TOKEN_KEY, data.token);
      setToken(data.token);
      setMessages(data.messages ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to start chat.");
    } finally {
      setLoading(false);
    }
  }

  async function sendMessage(event: React.FormEvent) {
    event.preventDefault();

    const message = draft.trim();

    if (!message || !token || sending) return;

    setSending(true);
    setError("");

    try {
      const response = await fetch("/api/support-chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-support-chat-token": token,
        },
        body: JSON.stringify({ action: "send", message }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to send message.");
      }

      setMessages((previous) =>
        previous.some((item) => item.id === data.message.id)
          ? previous
          : [...previous, data.message]
      );
      setDraft("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to send message.");
    } finally {
      setSending(false);
    }
  }

  if (!pathname || pathname === "/admin" || pathname.startsWith("/admin/")) {
    return null;
  }

  if (!supportChatEnabled) return null;

  if (
    pathname?.startsWith("/admin") ||
    pathname === "/checkout" ||
    pathname?.startsWith("/checkout/") ||
    pathname === "/test-connection" ||
    pathname?.startsWith("/test-connection/")
  ) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open Health Focus support chat"
        className="fixed bottom-20 right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-[#25BDB8] text-white shadow-lg transition hover:bg-[#1da9a4] sm:bottom-6"
      >
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.9-5.5a9 9 0 0 1-.9-4A8.5 8.5 0 0 1 12.5 3H13a8.5 8.5 0 0 1 8 8v.5Z" />
        </svg>
      </button>

      {open && (
        <section
          role="dialog"
          aria-label="Health Focus Support Chat"
          className="fixed bottom-20 right-3 z-[60] flex h-[min(440px,65vh)] w-[min(360px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl sm:bottom-6"
        >
          <header className="flex items-center justify-between bg-[#25BDB8] px-4 py-3 text-white">
            <div>
              <h2 className="text-sm font-semibold">Health Focus Support</h2>
              <p className="text-xs opacity-90">Your health. Our focus.</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close chat" className="rounded-full px-2 py-1 text-xl hover:bg-white/15">
              ×
            </button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto bg-[#F7F4EC] p-3">
            {!token && (
              <div className="rounded-xl bg-white p-4 text-center shadow-sm">
                <p className="mb-3 text-sm text-gray-700">
                  Chat with our team. No account or personal details needed.
                </p>
                <button
                  type="button"
                  onClick={startChat}
                  disabled={loading}
                  className="rounded-full bg-[#25BDB8] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {loading ? "Starting..." : "Start a chat"}
                </button>
              </div>
            )}

            {token && loading && messages.length === 0 && (
              <p className="text-center text-xs text-gray-500">Loading conversation...</p>
            )}

            {messages.map((message) => {
              const isCustomer = message.sender === "customer";

              return (
                <div
                  key={message.id}
                  className={`flex ${isCustomer ? "justify-end" : "justify-start"}`}
                >
                  <div className={`flex max-w-[85%] flex-col ${isCustomer ? "items-end" : "items-start"}`}>
                    <div
                      className={`relative w-fit rounded-2xl px-3 py-2 text-sm shadow-sm ${
                        isCustomer
                          ? "rounded-br-sm bg-[#25BDB8] text-white after:absolute after:bottom-0 after:right-[-7px] after:border-b-[8px] after:border-l-[8px] after:border-b-transparent after:border-l-[#25BDB8]"
                          : "rounded-bl-sm bg-white text-gray-800 after:absolute after:bottom-0 after:left-[-7px] after:border-b-[8px] after:border-r-[8px] after:border-b-transparent after:border-r-white"
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">{message.body}</p>
                    </div>
                    <time className={`mt-1 px-1 text-[10px] ${isCustomer ? "text-gray-500" : "text-gray-400"}`}>
                      {new Date(message.created_at).toLocaleString()}
                    </time>
                  </div>
                </div>
              );
            })}

            {token && !loading && messages.length === 0 && (
              <p className="text-center text-xs text-gray-500">
                Send us a message to get started.
              </p>
            )}

            {error && <p className="rounded-lg bg-red-50 p-2 text-xs text-red-700">{error}</p>}
            <div ref={bottomRef} />
          </div>

          {token && (
            <form onSubmit={sendMessage} className="flex gap-2 border-t border-gray-200 bg-white p-3">
              <textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                maxLength={2000}
                rows={1}
                placeholder="Write a message..."
                aria-label="Write a support message"
                className="min-h-10 max-h-24 flex-1 resize-y rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#25BDB8]"
              />
              <button
                type="submit"
                disabled={sending || !draft.trim()}
                className="self-end rounded-full bg-[#25BDB8] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {sending ? "..." : "Send"}
              </button>
            </form>
          )}
        </section>
      )}
    </>
  );
}
