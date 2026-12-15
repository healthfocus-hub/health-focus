"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

function getAnonymousId(storage: Storage, key: string) {
  let id = storage.getItem(key);

  if (!id) {
    id = crypto.randomUUID();
    storage.setItem(key, id);
  }

  return id;
}

export default function StoreAnalyticsTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (
      !pathname ||
      pathname === "/admin" ||
      pathname.startsWith("/admin/") ||
      pathname === "/api" ||
      pathname.startsWith("/api/")
    ) {
      return;
    }

    try {
      const visitorId = getAnonymousId(
        window.localStorage,
        "health-focus-analytics-visitor"
      );

      const sessionId = getAnonymousId(
        window.sessionStorage,
        "health-focus-analytics-session"
      );

      void fetch("/api/analytics", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          visitorId,
          sessionId,
          eventType: "page_view",
          pagePath: pathname,
        }),
        keepalive: true,
      }).catch(() => {
        // Analytics must never interrupt the shopping experience.
      });
    } catch {
      // Skip tracking when browser storage is unavailable.
    }
  }, [pathname]);

  return null;
}
