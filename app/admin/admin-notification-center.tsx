"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

type Notification = {
  id: string;
  event_type: string;
  title: string;
  message: string;
  href: string | null;
  read_at: string | null;
  created_at: string;
};

type Filter = "all" | "unread" | "read";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const rawData = window.atob(base64);
  return Uint8Array.from(rawData, (character) => character.charCodeAt(0));
}

const eventLabels: Record<string, string> = {
  order_created: "New order",
  payment_submitted: "Payment",
  low_stock: "Low stock",
  out_of_stock: "Out of stock",
  video_comment: "Video comment",
  expiry_warning: "Expiring soon",
  expired_stock: "Expired stock",
};

export default function AdminNotificationCenter() {
  const pathname = usePathname();

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushMessage, setPushMessage] = useState("");

  const loadNotifications = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/notifications", {
        cache: "no-store",
      });

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          setError("");
          return;
        }
        throw new Error("Unable to load notifications.");
      }

      const data = await response.json();

      setNotifications(data.notifications ?? []);
      setUnreadCount(data.unreadCount ?? 0);
      setError("");
    } catch {
      setError("Unable to refresh notifications.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (pathname === "/admin/login") return;

    loadNotifications();

    const interval = window.setInterval(loadNotifications, 20000);

    const handleFocus = () => loadNotifications();
    window.addEventListener("focus", handleFocus);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
    };
  }, [pathname, loadNotifications]);

  useEffect(() => {
    if (pathname === "/admin/login") return;

    let cancelled = false;

    async function checkPushSubscription() {
      try {
        if (
          !("serviceWorker" in navigator) ||
          !("PushManager" in window)
        ) {
          if (!cancelled) {
            setPushMessage("Phone push notifications are not supported by this browser.");
          }
          return;
        }

        const registration = await navigator.serviceWorker.register("/sw.js");
        const subscription = await registration.pushManager.getSubscription();

        if (!cancelled) setPushEnabled(Boolean(subscription));
      } catch {
        if (!cancelled) {
          setPushMessage("Unable to check this device's notification status.");
        }
      }
    }

    checkPushSubscription();

    return () => {
      cancelled = true;
    };
  }, [pathname]);

  async function enablePhoneNotifications() {
    setPushBusy(true);
    setPushMessage("");

    try {
      if (
        !("Notification" in window) ||
        !("serviceWorker" in navigator) ||
        !("PushManager" in window)
      ) {
        throw new Error("This browser does not support phone push notifications.");
      }

      const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!publicKey) {
        throw new Error("The public VAPID key is missing. Restart the development server and try again.");
      }

      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        throw new Error(
          permission === "denied"
            ? "Notifications are blocked. Allow them in your browser settings."
            : "Notification permission was not granted."
        );
      }

      await navigator.serviceWorker.register("/sw.js");
      const registration = await navigator.serviceWorker.ready;

      let subscription = await registration.pushManager.getSubscription();

      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
        });
      }

      const response = await fetch("/api/admin/push-subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription),
      });

      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || "Unable to register this device.");
      }

      setPushEnabled(true);
      setPushMessage("Phone notifications are enabled on this device.");
    } catch (error) {
      setPushMessage(
        error instanceof Error
          ? error.message
          : "Unable to enable phone notifications."
      );
    } finally {
      setPushBusy(false);
    }
  }

  async function disablePhoneNotifications() {
    setPushBusy(true);
    setPushMessage("");

    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();

      if (!subscription) {
        setPushEnabled(false);
        setPushMessage("This device is not subscribed.");
        return;
      }

      const response = await fetch("/api/admin/push-subscriptions", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      });

      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || "Unable to remove this device.");
      }

      await subscription.unsubscribe();
      setPushEnabled(false);
      setPushMessage("Phone notifications are disabled on this device.");
    } catch (error) {
      setPushMessage(
        error instanceof Error
          ? error.message
          : "Unable to disable phone notifications."
      );
    } finally {
      setPushBusy(false);
    }
  }

  async function updateNotification(
    id: string,
    action: "mark_read" | "mark_unread"
  ) {
    setBusyId(id);

    try {
      const response = await fetch("/api/admin/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          notificationId: id,
        }),
      });

      if (!response.ok) throw new Error();

      await loadNotifications();
    } catch {
      setError("Unable to update notification.");
    } finally {
      setBusyId(null);
    }
  }

  async function markAllRead() {
    setBusyId("all");

    try {
      const response = await fetch("/api/admin/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_all_read" }),
      });

      if (!response.ok) throw new Error();

      await loadNotifications();
    } catch {
      setError("Unable to mark notifications as read.");
    } finally {
      setBusyId(null);
    }
  }

  async function deleteNotification(id: string) {
    if (!window.confirm("Delete this notification?")) return;

    setBusyId(id);

    try {
      const response = await fetch(
        `/api/admin/notifications?id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );

      if (!response.ok) throw new Error();

      await loadNotifications();
    } catch {
      setError("Unable to delete notification.");
    } finally {
      setBusyId(null);
    }
  }

  if (pathname === "/admin/login") return null;

  const visibleNotifications = notifications.filter((item) => {
    if (filter === "unread") return !item.read_at;
    if (filter === "read") return !!item.read_at;
    return true;
  });

  return (
    <div className="relative">
          <button
            type="button"
            onClick={() => {
              setOpen((value) => !value);
              if (!open) loadNotifications();
            }}
            aria-label={`Notifications, ${unreadCount} unread`}
            aria-expanded={open}
            className="relative flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 bg-white text-[#111111] shadow-sm transition hover:border-[#25BDB8] hover:text-[#159F9A] sm:h-11 sm:w-11"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="h-4 w-4 sm:h-5 sm:w-5"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"
              />
            </svg>

            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-[#25BDB8] px-1 text-[9px] font-bold text-[#111111] sm:min-h-5 sm:min-w-5 sm:text-[10px]">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>

          {open && (
            <>
              <button
                type="button"
                aria-label="Close notifications"
                className="fixed inset-0 z-40 cursor-default"
                onClick={() => setOpen(false)}
              />

              <section className="absolute left-[calc(50%-12px)] right-auto z-50 mt-3 w-[min(86vw,360px)] -translate-x-1/2 overflow-hidden rounded-2xl border border-gray-200 bg-white text-[#111111] shadow-2xl sm:left-auto sm:right-0 sm:translate-x-0 sm:w-[390px]">
                <div className="flex items-center justify-between border-b border-gray-100 p-4">
                  <div>
                    <h2 className="text-base font-semibold">
                      Notifications
                    </h2>
                    <p className="mt-1 text-xs text-gray-500">
                      {unreadCount} unread notifications
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={loadNotifications}
                    className="rounded-lg px-3 py-2 text-xs font-medium text-[#159F9A] hover:bg-[#25BDB8]/10"
                  >
                    Refresh
                  </button>
                </div>

                <div className="border-b border-gray-100 px-4 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#111111]">
                        Phone notifications
                      </p>
                      <p className="mt-0.5 text-[11px] text-gray-500">
                        {pushEnabled
                          ? "This device is receiving push alerts."
                          : "Enable alerts when you are away from the dashboard."}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={pushBusy}
                      onClick={
                        pushEnabled
                          ? disablePhoneNotifications
                          : enablePhoneNotifications
                      }
                      className="shrink-0 rounded-full bg-[#25BDB8] px-3 py-2 text-[11px] font-semibold text-[#111111] transition hover:bg-[#25F4EE] disabled:opacity-50"
                    >
                      {pushBusy
                        ? "Please wait..."
                        : pushEnabled
                          ? "Disable on this device"
                          : "Enable phone alerts"}
                    </button>
                  </div>

                  {pushMessage && (
                    <p
                      role="status"
                      className="mt-2 text-[11px] text-gray-600"
                    >
                      {pushMessage}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 border-b border-gray-100 px-3 py-2">
                  <div className="flex gap-1">
                    {(["all", "unread", "read"] as Filter[]).map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setFilter(item)}
                        className={`rounded-full px-3 py-2 text-xs font-medium capitalize ${
                          filter === item
                            ? "bg-[#25BDB8]/15 text-[#117F7B]"
                            : "text-gray-500 hover:bg-gray-100"
                        }`}
                      >
                        {item}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={unreadCount === 0 || busyId === "all"}
                    onClick={markAllRead}
                    className="text-xs font-medium text-[#159F9A] disabled:opacity-40"
                  >
                    Mark all read
                  </button>
                </div>

                {error && (
                  <p className="px-4 py-2 text-xs text-red-600">{error}</p>
                )}

                <div className="max-h-[65vh] overflow-y-auto">
                  {loading ? (
                    <p className="p-6 text-center text-sm text-gray-500">
                      Loading notifications...
                    </p>
                  ) : visibleNotifications.length === 0 ? (
                    <div className="px-5 py-10 text-center">
                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#25BDB8]/10 text-[#159F9A]">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-6 w-6">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
                        </svg>
                      </div>
                      <p className="mt-3 text-sm font-medium">
                        You're all caught up
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        New store activity will appear here.
                      </p>
                    </div>
                  ) : (
                    visibleNotifications.map((item) => {
                      const safeHref =
                        item.href?.startsWith("/") &&
                        !item.href.startsWith("//")
                          ? item.href
                          : null;

                      return (
                        <article
                          key={item.id}
                          className={`border-b border-gray-100 p-4 ${
                            !item.read_at ? "bg-[#25BDB8]/[0.06]" : ""
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-[#25BDB8]" />

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[10px] font-semibold uppercase tracking-wide text-[#159F9A]">
                                  {eventLabels[item.event_type] ?? "Update"}
                                </span>
                                {!item.read_at && (
                                  <span className="text-[10px] font-semibold text-[#159F9A]">
                                    NEW
                                  </span>
                                )}
                              </div>

                              <h3 className="mt-1 text-sm font-semibold">
                                {item.title}
                              </h3>

                              <p className="mt-1 text-xs leading-5 text-gray-600">
                                {item.message}
                              </p>

                              <p className="mt-2 text-[10px] text-gray-400">
                                {new Date(item.created_at).toLocaleString()}
                              </p>

                              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                                {safeHref && (
                                  <Link
                                    href={safeHref}
                                    onClick={() => {
                                      if (!item.read_at) {
                                        updateNotification(item.id, "mark_read");
                                      }
                                      setOpen(false);
                                    }}
                                    className="text-xs font-semibold text-[#159F9A]"
                                  >
                                    View details
                                  </Link>
                                )}

                                <button
                                  type="button"
                                  disabled={busyId === item.id}
                                  onClick={() =>
                                    updateNotification(
                                      item.id,
                                      item.read_at ? "mark_unread" : "mark_read"
                                    )
                                  }
                                  className="text-xs text-gray-500 hover:text-[#159F9A] disabled:opacity-40"
                                >
                                  Mark {item.read_at ? "unread" : "read"}
                                </button>

                                <button
                                  type="button"
                                  disabled={busyId === item.id}
                                  onClick={() => deleteNotification(item.id)}
                                  className="text-xs text-red-500 hover:text-red-700 disabled:opacity-40"
                                >
                                  Delete
                                </button>
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>

                <div className="border-t border-gray-100 bg-[#F7F4EC]/60 px-4 py-3">
                  <p className="text-center text-[11px] text-gray-500">
                    Health Focus · Admin notifications
                  </p>
                </div>
              </section>
            </>
          )}
    </div>
  );
}
