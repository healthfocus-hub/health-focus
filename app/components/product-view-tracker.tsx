"use client";

import { useEffect } from "react";

export default function ProductViewTracker({
  productId,
  slug,
}: {
  productId: string;
  slug: string;
}) {
  useEffect(() => {
    try {
      let visitorId = localStorage.getItem(
        "health-focus-analytics-visitor"
      );

      if (!visitorId) {
        visitorId = crypto.randomUUID();
        localStorage.setItem(
          "health-focus-analytics-visitor",
          visitorId
        );
      }

      let sessionId = sessionStorage.getItem(
        "health-focus-analytics-session"
      );

      if (!sessionId) {
        sessionId = crypto.randomUUID();
        sessionStorage.setItem(
          "health-focus-analytics-session",
          sessionId
        );
      }

      void fetch("/api/analytics", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          visitorId,
          sessionId,
          eventType: "product_view",
          pagePath: `/products/${slug}`,
          productId,
        }),
        keepalive: true,
      }).catch(() => {
        // Analytics must never interrupt shopping.
      });
    } catch {
      // Skip tracking when browser storage is unavailable.
    }
  }, [productId, slug]);

  return null;
}
