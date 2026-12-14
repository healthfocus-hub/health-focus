import * as webpush from "web-push";
import { supabaseAdmin } from "@/lib/supabase-admin";

type PushPayload = {
  title: string;
  message: string;
  href?: string;
  tag?: string;
};

type PushEvent =
  | "order_created"
  | "payment_submitted"
  | "low_stock"
  | "out_of_stock"
  | "video_comment"
  | "expiry_warning"
  | "expired_stock";

let vapidConfigured = false;

function configureVapid() {
  if (vapidConfigured) return;

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;

  if (!publicKey || !privateKey) {
    throw new Error("VAPID environment variables are missing.");
  }

  webpush.setVapidDetails(
    "mailto:bfsuma2006@gmail.com",
    publicKey,
    privateKey
  );

  vapidConfigured = true;
}

export async function sendAdminPushNotification(
  adminUserId: string,
  eventType: PushEvent,
  payload: PushPayload
) {
  try {
    configureVapid();

    const { data: preference, error: preferenceError } =
      await supabaseAdmin
        .from("admin_notification_preferences")
        .select("phone_push_enabled")
        .eq("admin_user_id", adminUserId)
        .eq("event_type", eventType)
        .maybeSingle();

    if (preferenceError) {
      console.error("Push preference lookup failed:", preferenceError);
      return;
    }

    // Match the existing notification preference defaults.
    if (preference && preference.phone_push_enabled === false) {
      return;
    }

    const { data: subscriptions, error } = await supabaseAdmin
      .from("admin_push_subscriptions")
      .select("endpoint,p256dh,auth_key")
      .eq("admin_user_id", adminUserId);

    if (error) {
      console.error("Push subscription lookup failed:", error);
      return;
    }

    if (!subscriptions?.length) return;

    const notificationPayload = JSON.stringify({
      title: payload.title,
      message: payload.message,
      href: payload.href || "/admin",
      tag: payload.tag || `health-focus-${eventType}`,
    });

    await Promise.all(
      subscriptions.map(async (subscription) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: subscription.endpoint,
              keys: {
                p256dh: subscription.p256dh,
                auth: subscription.auth_key,
              },
            },
            notificationPayload
          );
        } catch (pushError: unknown) {
          const statusCode =
            typeof pushError === "object" &&
            pushError !== null &&
            "statusCode" in pushError
              ? Number(pushError.statusCode)
              : 0;

          if (statusCode === 404 || statusCode === 410) {
            const { error: deleteError } = await supabaseAdmin
              .from("admin_push_subscriptions")
              .delete()
              .eq("admin_user_id", adminUserId)
              .eq("endpoint", subscription.endpoint);

            if (deleteError) {
              console.error("Expired subscription cleanup failed:", deleteError);
            }
          } else {
            console.error("Push delivery failed:", pushError);
          }
        }
      })
    );
  } catch (error) {
    console.error("Admin push notification error:", error);
  }
}
