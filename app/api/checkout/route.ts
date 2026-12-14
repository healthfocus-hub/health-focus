import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { sendAdminPushNotification } from "@/lib/push-notifications";

type CheckoutItem = {
  id: string;
  quantity: number;
};

type PaymentMethod =
  | "bank_transfer"
  | "mtn_mobile_money"
  | "cash_on_delivery";

type InventoryChange = {
  product_id: string;
  old_quantity: number;
  new_quantity: number;
  threshold: number;
  low_stock_crossed: boolean;
  out_of_stock_crossed: boolean;
};

async function cleanupCheckoutRecords(
  orderId: string,
  includePayment: boolean
) {
  if (includePayment) {
    const { error } = await supabaseAdmin
      .from("payments")
      .delete()
      .eq("order_id", orderId);

    if (error) {
      console.error("[CHECKOUT CLEANUP] Payment deletion failed:", error.message);
      return false;
    }
  }

  const { error: itemsError } = await supabaseAdmin
    .from("order_items")
    .delete()
    .eq("order_id", orderId);

  if (itemsError) {
    console.error("[CHECKOUT CLEANUP] Order items deletion failed:", itemsError.message);
    return false;
  }

  const { error: orderError } = await supabaseAdmin
    .from("orders")
    .delete()
    .eq("id", orderId);

  if (orderError) {
    console.error("[CHECKOUT CLEANUP] Order deletion failed:", orderError.message);
    return false;
  }

  return true;
}

async function notifyAdminsOfNewOrder(order: {
  id: string;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  total: number;
  currency: string;
  payment_method: PaymentMethod;
}) {
  try {
    const { data: admins, error: adminsError } = await supabaseAdmin
      .from("admin_profiles")
      .select("user_id")
      .eq("is_active", true);

    if (adminsError) throw adminsError;

    const adminIds = [
      ...new Set((admins ?? []).map((admin) => admin.user_id)),
    ];

    if (adminIds.length === 0) return;

    const { data: preferences, error: preferencesError } =
      await supabaseAdmin
        .from("admin_notification_preferences")
        .select("admin_user_id, in_dashboard_enabled")
        .in("admin_user_id", adminIds)
        .eq("event_type", "order_created");

    if (preferencesError) throw preferencesError;

    const recipients = adminIds.filter((adminId) => {
      const preference = (preferences ?? []).find(
        (item) => item.admin_user_id === adminId
      );

      return preference?.in_dashboard_enabled !== false;
    });

    const notifications = recipients.map((adminId) => ({
      admin_user_id: adminId,
      event_type: "order_created",
      title: "New order received",
      message: `${order.customer_name} placed order ${order.order_number}. Total: ${order.currency} ${order.total.toFixed(2)}.`,
      href: `/admin/orders/${order.id}`,
      entity_type: "order",
      entity_id: order.id,
      metadata: {
        order_number: order.order_number,
        customer_name: order.customer_name,
        customer_phone: order.customer_phone,
        total: order.total,
        currency: order.currency,
        payment_method: order.payment_method,
      },
    }));

    if (notifications.length > 0) {
      const { error } = await supabaseAdmin
        .from("admin_notifications")
        .insert(notifications);

      if (error) throw error;
    }

    await Promise.all(
      adminIds.map((adminId) =>
        sendAdminPushNotification(adminId, "order_created", {
          title: "New order received",
          message: `${order.customer_name} placed order ${order.order_number}. Total: ${order.currency} ${order.total.toFixed(2)}.`,
          href: `/admin/orders/${order.id}`,
          tag: `health-focus-order-${order.id}`,
        })
      )
    );
  } catch (error) {
    console.error("[NEW ORDER NOTIFICATION] Failed:", error);
  }
}

async function notifyAdminsOfPaymentSubmission(order: {
  id: string;
  order_number: string;
  customer_name: string;
  payment_method: PaymentMethod;
  payment_reference: string;
}) {
  try {
    const { data: admins, error: adminsError } = await supabaseAdmin
      .from("admin_profiles")
      .select("user_id")
      .eq("is_active", true);

    if (adminsError) throw adminsError;

    const adminIds = [
      ...new Set((admins ?? []).map((admin) => admin.user_id)),
    ];

    if (adminIds.length === 0) return;

    const { data: preferences, error: preferencesError } =
      await supabaseAdmin
        .from("admin_notification_preferences")
        .select("admin_user_id, in_dashboard_enabled")
        .in("admin_user_id", adminIds)
        .eq("event_type", "payment_submitted");

    if (preferencesError) throw preferencesError;

    const recipients = adminIds.filter((adminId) => {
      const preference = (preferences ?? []).find(
        (item) => item.admin_user_id === adminId
      );

      return preference?.in_dashboard_enabled !== false;
    });

    const paymentMethodLabel =
      order.payment_method === "bank_transfer"
        ? "Bank transfer"
        : order.payment_method === "mtn_mobile_money"
          ? "MTN Mobile Money"
          : "Other payment";

    const notifications = recipients.map((adminId) => ({
      admin_user_id: adminId,
      event_type: "payment_submitted",
      title: "Payment reference submitted",
      message: `${order.customer_name} submitted a ${paymentMethodLabel} reference for order ${order.order_number}. Reference: ${order.payment_reference}`,
      href: `/admin/orders/${order.id}`,
      entity_type: "order",
      entity_id: order.id,
      metadata: {
        order_number: order.order_number,
        customer_name: order.customer_name,
        payment_method: order.payment_method,
        payment_reference: order.payment_reference,
      },
    }));

    if (notifications.length > 0) {
      const { error } = await supabaseAdmin
        .from("admin_notifications")
        .insert(notifications);

      if (error) throw error;
    }

    await Promise.all(
      adminIds.map((adminId) =>
        sendAdminPushNotification(adminId, "payment_submitted", {
          title: "Payment reference submitted",
          message: `${order.customer_name} submitted a payment reference for order ${order.order_number}.`,
          href: `/admin/orders/${order.id}`,
          tag: `health-focus-payment-${order.id}`,
        })
      )
    );
  } catch (error) {
    console.error("[PAYMENT SUBMISSION NOTIFICATION] Failed:", error);
  }
}

async function notifyAdminsOfInventoryChanges(
  changes: InventoryChange[],
  products: { id: string; name: string }[]
) {
  try {
    const events = changes.flatMap((change) => {
      const product = products.find(
        (item) => item.id === change.product_id
      );

      const productName = product?.name ?? "A product";
      const notifications = [];

      if (change.low_stock_crossed) {
        notifications.push({
          event_type: "low_stock",
          title: "Low stock alert",
          message: `${productName} has reached its low-stock level. Only ${change.new_quantity} units remain.`,
          href: `/admin/products/${change.product_id}/edit`,
          entity_type: "product",
          entity_id: change.product_id,
          metadata: {
            product_name: productName,
            remaining_stock: change.new_quantity,
            low_stock_threshold: change.threshold,
          },
        });
      }

      if (change.out_of_stock_crossed) {
        notifications.push({
          event_type: "out_of_stock",
          title: "Product out of stock",
          message: `${productName} is now out of stock.`,
          href: `/admin/products/${change.product_id}/edit`,
          entity_type: "product",
          entity_id: change.product_id,
          metadata: {
            product_name: productName,
            remaining_stock: 0,
          },
        });
      }

      return notifications;
    });

    if (events.length === 0) return;

    const { data: admins, error: adminsError } = await supabaseAdmin
      .from("admin_profiles")
      .select("user_id")
      .eq("is_active", true);

    if (adminsError) throw adminsError;

    const adminIds = [
      ...new Set((admins ?? []).map((admin) => admin.user_id)),
    ];

    if (adminIds.length === 0) return;

    const { data: preferences, error: preferencesError } =
      await supabaseAdmin
        .from("admin_notification_preferences")
        .select("admin_user_id, event_type, in_dashboard_enabled")
        .in("admin_user_id", adminIds)
        .in("event_type", ["low_stock", "out_of_stock"]);

    if (preferencesError) throw preferencesError;

    const notifications = events.flatMap((event) =>
      adminIds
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
          ...event,
        }))
    );

    if (notifications.length > 0) {
      const { error } = await supabaseAdmin
        .from("admin_notifications")
        .insert(notifications);

      if (error) throw error;
    }

    await Promise.all(
      events.flatMap((event) =>
        adminIds.map((adminId) =>
          sendAdminPushNotification(
            adminId,
            event.event_type as "low_stock" | "out_of_stock",
            {
              title: event.title,
              message: event.message,
              href: event.href,
              tag: `health-focus-${event.event_type}-${event.entity_id}`,
            }
          )
        )
      )
    );
  } catch (error) {
    console.error("[INVENTORY NOTIFICATION] Failed:", error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const {
      fullName,
      phone,
      address,
      notes,
      items,
      deliveryArea,
      deliveryLocation,
    } = body;
    const paymentMethod = body.paymentMethod as PaymentMethod;
    const paymentReference = body.paymentReference;

    if (
      typeof fullName !== "string" ||
      !fullName.trim() ||
      typeof phone !== "string" ||
      !phone.trim() ||
      typeof address !== "string" ||
      !address.trim()
    ) {
      return NextResponse.json(
        { error: "Please complete all required customer details." },
        { status: 400 }
      );
    }

    if (
      ![
        "bank_transfer",
        "mtn_mobile_money",
        "cash_on_delivery",
      ].includes(paymentMethod)
    ) {
      return NextResponse.json(
        { error: "Please select a valid payment method." },
        { status: 400 }
      );
    }

    const { data: paymentSettings, error: settingsError } =
      await supabaseAdmin
        .from("payment_settings")
        .select("*")
        .eq("id", "default")
        .single();

    if (settingsError || !paymentSettings) {
      return NextResponse.json(
        { error: "Unable to verify payment options." },
        { status: 500 }
      );
    }

    if (
      paymentMethod === "bank_transfer" &&
      !paymentSettings.bank_transfer_enabled
    ) {
      return NextResponse.json(
        { error: "Bank transfer is currently unavailable." },
        { status: 400 }
      );
    }

    if (
      paymentMethod === "mtn_mobile_money" &&
      !paymentSettings.mtn_enabled
    ) {
      return NextResponse.json(
        { error: "MTN Mobile Money is currently unavailable." },
        { status: 400 }
      );
    }

    if (
      paymentMethod === "cash_on_delivery" &&
      !paymentSettings.cash_on_delivery_enabled
    ) {
      return NextResponse.json(
        { error: "Cash on Delivery is currently unavailable." },
        { status: 400 }
      );
    }

    let reference: string | null = null;

    if (paymentMethod !== "cash_on_delivery") {
      if (
        typeof paymentReference !== "string" ||
        !paymentReference.trim() ||
        paymentReference.trim().length > 150
      ) {
        return NextResponse.json(
          { error: "Please enter your payment transaction reference." },
          { status: 400 }
        );
      }

      reference = paymentReference.trim();
    }

    if (
      !Array.isArray(items) ||
      items.length === 0 ||
      items.length > 50
    ) {
      return NextResponse.json(
        { error: "Your cart is empty or invalid." },
        { status: 400 }
      );
    }

    const validItems = items.every(
      (item: CheckoutItem) =>
        item &&
        typeof item.id === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          item.id
        ) &&
        Number.isInteger(item.quantity) &&
        item.quantity >= 1 &&
        item.quantity <= 100
    );

    if (!validItems) {
      return NextResponse.json(
        { error: "Invalid cart items." },
        { status: 400 }
      );
    }

    const productIds = items.map(
      (item: CheckoutItem) => item.id
    );

    if (new Set(productIds).size !== productIds.length) {
      return NextResponse.json(
        { error: "Duplicate cart items detected." },
        { status: 400 }
      );
    }

    const { data: products, error: productsError } =
      await supabaseAdmin
        .from("products")
        .select("id, name, slug, price, currency")
        .in("id", productIds)
        .eq("status", "published");

    if (productsError) {
      console.error(
        "Checkout product lookup failed:",
        productsError.message
      );

      return NextResponse.json(
        { error: "Unable to verify products." },
        { status: 500 }
      );
    }

    if (!products || products.length !== items.length) {
      return NextResponse.json(
        { error: "Some products are unavailable." },
        { status: 400 }
      );
    }

    const currencies = [
      ...new Set(products.map((product) => product.currency)),
    ];

    if (currencies.length !== 1) {
      return NextResponse.json(
        { error: "Mixed currencies are not supported." },
        { status: 400 }
      );
    }

    if (
      products.some(
        (product) => product.price === null || product.price < 0
      )
    ) {
      return NextResponse.json(
        { error: "A product has an invalid price." },
        { status: 400 }
      );
    }

    const currency = currencies[0];

    const orderItems = items.map((item: CheckoutItem) => {
      const product = products.find((p) => p.id === item.id)!;
      const unitPrice = Number(product.price);
      const lineTotal = unitPrice * item.quantity;

      return {
        product_id: product.id,
        product_name_snapshot: product.name,
        product_slug_snapshot: product.slug,
        unit_price: unitPrice,
        quantity: item.quantity,
        line_total: lineTotal,
        currency,
      };
    });

    const subtotal = orderItems.reduce(
      (sum, item) => sum + item.line_total,
      0
    );

    if (deliveryArea !== "juba" && deliveryArea !== "outside_juba") {
      return NextResponse.json(
        { error: "Please select a valid delivery area." },
        { status: 400 }
      );
    }

    if (
      deliveryArea === "outside_juba" &&
      (typeof deliveryLocation !== "string" ||
        !deliveryLocation.trim() ||
        deliveryLocation.trim().length > 150)
    ) {
      return NextResponse.json(
        { error: "Please enter your town or delivery location." },
        { status: 400 }
      );
    }

    if (currency !== "USD" && currency !== "SSP") {
      return NextResponse.json(
        { error: "Checkout currently supports USD and SSP only." },
        { status: 400 }
      );
    }

    const { data: deliverySetting, error: deliverySettingError } =
      await supabaseAdmin
        .from("store_settings")
        .select("setting_value")
        .eq("setting_key", "delivery_pricing")
        .maybeSingle();

    if (deliverySettingError) {
      console.error("Delivery pricing lookup failed:", deliverySettingError.message);
      return NextResponse.json(
        { error: "Unable to verify delivery pricing. Please try again." },
        { status: 500 }
      );
    }

    const deliveryConfig = deliverySetting?.setting_value as
      | {
          juba_fee_usd?: number;
          outside_juba_fee_usd?: number;
          free_delivery_threshold_usd?: number;
          exchange_rate_usd_to_ssp?: number;
        }
      | null;

    const jubaFee = Number(deliveryConfig?.juba_fee_usd ?? 2);
    const outsideFee = Number(deliveryConfig?.outside_juba_fee_usd ?? 5);
    const freeThreshold = Number(deliveryConfig?.free_delivery_threshold_usd ?? 150);
    const configuredRate = Number(deliveryConfig?.exchange_rate_usd_to_ssp ?? 0);

    if (
      !Number.isFinite(jubaFee) || jubaFee < 0 ||
      !Number.isFinite(outsideFee) || outsideFee < 0 ||
      !Number.isFinite(freeThreshold) || freeThreshold <= 0
    ) {
      return NextResponse.json(
        { error: "Delivery pricing is not configured correctly." },
        { status: 500 }
      );
    }

    if (currency === "SSP" &&
      (!Number.isFinite(configuredRate) || configuredRate <= 0)) {
      return NextResponse.json(
        { error: "SSP checkout is unavailable until the market exchange rate is configured." },
        { status: 400 }
      );
    }

    const exchangeRateUsed = currency === "SSP" ? configuredRate : null;
    const thresholdInOrderCurrency =
      freeThreshold * (currency === "SSP" ? configuredRate : 1);

    const deliveryFee =
      subtotal >= thresholdInOrderCurrency
        ? 0
        : Math.round(
            (deliveryArea === "juba" ? jubaFee : outsideFee) *
            (currency === "SSP" ? configuredRate : 1) * 100
          ) / 100;

    const total = Math.round((subtotal + deliveryFee) * 100) / 100;

    const orderNumber = `HF-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;

    const { data: existingCustomer, error: customerLookupError } =
      await supabaseAdmin
        .from("customers")
        .select("id")
        .eq("phone", phone.trim())
        .limit(1)
        .maybeSingle();

    if (customerLookupError) {
      console.error(
        "Customer lookup failed:",
        customerLookupError.message
      );

      return NextResponse.json(
        { error: "Unable to verify customer details." },
        { status: 500 }
      );
    }

    let customerId = existingCustomer?.id;

    if (!customerId) {
      const { data: newCustomer, error: customerInsertError } =
        await supabaseAdmin
          .from("customers")
          .insert({
            full_name: fullName.trim(),
            phone: phone.trim(),
            email: null,
          })
          .select("id")
          .single();

      if (customerInsertError || !newCustomer) {
        console.error(
          "Customer creation failed:",
          customerInsertError?.message
        );

        return NextResponse.json(
          { error: "Unable to save customer details." },
          { status: 500 }
        );
      }

      customerId = newCustomer.id;
    }

    const { data: order, error: orderError } = await supabaseAdmin
      .from("orders")
      .insert({
        order_number: orderNumber,
        customer_id: customerId,
        customer_name: fullName.trim(),
        customer_phone: phone.trim(),
        delivery_method: "delivery",
        delivery_address: address.trim(),
        delivery_area: deliveryArea,
        delivery_location:
          deliveryArea === "outside_juba" ? deliveryLocation.trim() : null,
        exchange_rate_used: exchangeRateUsed,
        customer_note:
          typeof notes === "string" && notes.trim()
            ? notes.trim()
            : null,
        subtotal,
        delivery_fee: deliveryFee,
        total,
        currency,
        order_status: "pending_confirmation",
        payment_status: "pending",
        payment_method: paymentMethod,
        payment_reference: reference,
      })
      .select("id, order_number")
      .single();

    if (orderError || !order) {
      console.error("Order creation failed:", orderError?.message);

      return NextResponse.json(
        { error: "Unable to create your order." },
        { status: 500 }
      );
    }

    const { error: itemsError } = await supabaseAdmin
      .from("order_items")
      .insert(
        orderItems.map((item) => ({
          ...item,
          order_id: order.id,
        }))
      );

    if (itemsError) {
      console.error(
        "Order items insertion failed:",
        itemsError.message
      );

      if (!(await cleanupCheckoutRecords(order.id, false))) {
        console.error(
          "[CHECKOUT CLEANUP] Manual cleanup may be required for order:",
          order.id
        );
      }

      return NextResponse.json(
        { error: "Unable to save order items." },
        { status: 500 }
      );
    }

    // Create the payment record linked to this order.
    const paymentStatus =
      paymentMethod === "cash_on_delivery"
        ? "pending"
        : "awaiting_verification";

    const { error: paymentError } = await supabaseAdmin
      .from("payments")
      .insert({
        order_id: order.id,
        payment_method_code: paymentMethod,
        provider_reference: reference,
        amount: total,
        currency,
        status: paymentStatus,
      });

    if (paymentError) {
      console.error(
        "[CHECKOUT PAYMENT RECORD] Creation failed:",
        paymentError.message
      );

      if (!(await cleanupCheckoutRecords(order.id, false))) {
        console.error(
          "[CHECKOUT CLEANUP] Manual cleanup may be required for order:",
          order.id
        );
      }

      return NextResponse.json(
        { error: "Unable to record payment details. Please try again." },
        { status: 500 }
      );
    }

    // Atomically reserve inventory after the order and payment are saved.
    const { data: inventoryChanges, error: inventoryError } =
      await supabaseAdmin.rpc("reserve_checkout_stock", {
        p_order_id: order.id,
        p_items: items.map((item: CheckoutItem) => ({
          id: item.id,
          quantity: item.quantity,
        })),
      });

    if (inventoryError) {
      console.error(
        "[CHECKOUT INVENTORY RESERVATION] Failed:",
        inventoryError.message
      );

      if (!(await cleanupCheckoutRecords(order.id, true))) {
        console.error(
          "[CHECKOUT CLEANUP] Manual cleanup may be required for order:",
          order.id
        );
      }

      if (inventoryError.message.includes("INSUFFICIENT_STOCK")) {
        return NextResponse.json(
          {
            error:
              "One or more products no longer have enough stock. Please update your cart and try again.",
          },
          { status: 409 }
        );
      }

      if (inventoryError.message.includes("PRODUCT_UNAVAILABLE")) {
        return NextResponse.json(
          {
            error:
              "One or more products are no longer available. Please update your cart.",
          },
          { status: 409 }
        );
      }

      return NextResponse.json(
        { error: "Unable to reserve product inventory. Please try again." },
        { status: 500 }
      );
    }

    // Notify administrators about inventory threshold crossings.
    await notifyAdminsOfInventoryChanges(
      (inventoryChanges ?? []) as InventoryChange[],
      products.map((product) => ({
        id: product.id,
        name: product.name,
      }))
    );

    // Notify administrators after the complete order is saved.
    await notifyAdminsOfNewOrder({
      id: order.id,
      order_number: order.order_number,
      customer_name: fullName.trim(),
      customer_phone: phone.trim(),
      total,
      currency,
      payment_method: paymentMethod,
    });

    // Notify administrators when a customer submits a payment reference.
    if (paymentMethod !== "cash_on_delivery" && reference) {
      await notifyAdminsOfPaymentSubmission({
        id: order.id,
        order_number: order.order_number,
        customer_name: fullName.trim(),
        payment_method: paymentMethod,
        payment_reference: reference,
      });
    }

    return NextResponse.json(
      {
        success: true,
        orderNumber: order.order_number,
        message: "Order submitted successfully.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Checkout API error:", error);

    return NextResponse.json(
      { error: "Something went wrong during checkout." },
      { status: 500 }
    );
  }
}
