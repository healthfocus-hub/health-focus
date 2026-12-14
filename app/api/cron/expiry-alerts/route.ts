import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { sendAdminPushNotification } from "@/lib/push-notifications";

type ExpiryEvent = {
  batch_id: string;
  product_id: string;
  product_name: string;
  batch_number: string;
  expiry_date: string;
  quantity_remaining: number;
  event_type: "expiry_warning" | "expired_stock";
};

function getJubaDate() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Juba",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return `${values.year}-${values.month}-${values.day}`;
}

function addDays(date: string, days: number) {
  const result = new Date(`${date}T00:00:00.000Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

export async function GET(request: Request) {
  try {
    const secret = process.env.CRON_SECRET;

    if (!secret) {
      console.error("[EXPIRY ALERTS] CRON_SECRET is not configured.");
      return NextResponse.json(
        { error: "Cron authentication is not configured." },
        { status: 500 }
      );
    }

    if (request.headers.get("authorization") !== `Bearer ${secret}`) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    const today = getJubaDate();
    const warningDate = addDays(today, 30);

    const { data: batches, error: batchesError } = await supabaseAdmin
      .from("product_batches")
      .select(
        "id,product_id,batch_number,expiry_date,quantity_remaining"
      )
      .gt("quantity_remaining", 0)
      .not("expiry_date", "is", null)
      .lte("expiry_date", warningDate);

    if (batchesError) throw batchesError;

    if (!batches?.length) {
      return NextResponse.json({
        success: true,
        checked_date: today,
        batches_found: 0,
        alerts_created: 0,
      });
    }

    const productIds = [
      ...new Set(batches.map((batch) => batch.product_id)),
    ];

    const { data: products, error: productsError } = await supabaseAdmin
      .from("products")
      .select("id,name")
      .in("id", productIds);

    if (productsError) throw productsError;

    const productNames = new Map(
      (products ?? []).map((product) => [product.id, product.name])
    );

    const { data: admins, error: adminsError } = await supabaseAdmin
      .from("admin_profiles")
      .select("user_id")
      .eq("is_active", true);

    if (adminsError) throw adminsError;

    const adminIds = [
      ...new Set((admins ?? []).map((admin) => admin.user_id)),
    ];

    if (adminIds.length === 0) {
      return NextResponse.json({
        success: true,
        checked_date: today,
        batches_found: batches.length,
        alerts_created: 0,
        message: "No active administrators found.",
      });
    }

    const { data: preferences, error: preferencesError } =
      await supabaseAdmin
        .from("admin_notification_preferences")
        .select("admin_user_id,event_type,in_dashboard_enabled")
        .in("admin_user_id", adminIds)
        .in("event_type", ["expiry_warning", "expired_stock"]);

    if (preferencesError) throw preferencesError;

    const events: ExpiryEvent[] = batches.flatMap((batch) => {
      const productName = productNames.get(batch.product_id);

      if (!productName || !batch.expiry_date) return [];

      return [{
        batch_id: batch.id,
        product_id: batch.product_id,
        product_name: productName,
        batch_number: batch.batch_number,
        expiry_date: batch.expiry_date,
        quantity_remaining: batch.quantity_remaining,
        event_type:
          batch.expiry_date < today
            ? "expired_stock"
            : "expiry_warning",
      }];
    });

    let alertsCreated = 0;
    let duplicatesSkipped = 0;

    for (const event of events) {
      const { data: claim, error: claimError } = await supabaseAdmin
        .from("product_batch_expiry_alerts")
        .insert({
          batch_id: event.batch_id,
          event_type: event.event_type,
          expiry_date: event.expiry_date,
        })
        .select("id")
        .maybeSingle();

      if (claimError) {
        if (claimError.code === "23505") {
          duplicatesSkipped++;
          continue;
        }

        throw claimError;
      }

      if (!claim) continue;

      const isExpired = event.event_type === "expired_stock";

      const title = isExpired
        ? "Expired batch — stock remaining"
        : "Batch expiring soon";

      const message = isExpired
        ? `${event.product_name}, batch ${event.batch_number}, expired on ${event.expiry_date}. ${event.quantity_remaining} units remain.`
        : `${event.product_name}, batch ${event.batch_number}, expires on ${event.expiry_date}. ${event.quantity_remaining} units remain.`;

      const notification = {
        event_type: event.event_type,
        title,
        message,
        href: `/admin/products/${event.product_id}/edit`,
        entity_type: "product_batch",
        entity_id: event.batch_id,
        metadata: {
          product_name: event.product_name,
          batch_number: event.batch_number,
          expiry_date: event.expiry_date,
          quantity_remaining: event.quantity_remaining,
        },
      };

      const dashboardNotifications = adminIds
        .filter((adminId) => {
          const preference = (preferences ?? []).find(
            (item) =>
              item.admin_user_id === adminId &&
              item.event_type === event.event_type
          );

          return preference?.in_dashboard_enabled !== false;
        })
        .map((adminId) => ({
          admin_user_id: adminId,
          ...notification,
        }));

      if (dashboardNotifications.length > 0) {
        const { error: notificationError } = await supabaseAdmin
          .from("admin_notifications")
          .insert(dashboardNotifications);

        if (notificationError) {
          await supabaseAdmin
            .from("product_batch_expiry_alerts")
            .delete()
            .eq("id", claim.id);

          throw notificationError;
        }
      }

      await Promise.all(
        adminIds.map((adminId) =>
          sendAdminPushNotification(
            adminId,
            event.event_type,
            {
              title,
              message,
              href: notification.href,
              tag: `health-focus-${event.event_type}-${event.batch_id}`,
            }
          )
        )
      );

      alertsCreated++;
    }

    return NextResponse.json({
      success: true,
      checked_date: today,
      warning_through: warningDate,
      batches_found: batches.length,
      alerts_created: alertsCreated,
      duplicates_skipped: duplicatesSkipped,
    });
  } catch (error) {
    console.error("[EXPIRY ALERTS] Check failed:", error);

    return NextResponse.json(
      { error: "Unable to complete the expiry alert check." },
      { status: 500 }
    );
  }
}
