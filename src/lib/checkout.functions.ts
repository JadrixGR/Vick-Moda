import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  createPaymentPreference,
  getPayment,
  getPaymentErrorMessage,
} from "@/lib/mercadopago.server";
import { resolveProductImage } from "@/lib/product-image";
import {
  DEFAULT_SHIPPING,
  quoteShipping,
  type DeliveryZone,
  type ShippingSettings,
} from "@/lib/shipping";

const CartInput = z.object({
  customer: z.object({
    name: z.string().trim().min(2).max(80),
    phone: z.string().trim().min(6).max(20),
    email: z.string().trim().email().max(120),
    addressLine: z.string().trim().min(5).max(200),
    addressReference: z.string().trim().max(200).default(""),
    district: z.string().trim().max(100).default(""),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  }),
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        size: z.string().max(20).default(""),
        color: z.string().max(40).default(""),
        quantity: z.number().int().min(1).max(20),
      }),
    )
    .min(1)
    .max(30),
});

type CheckoutResult = { checkoutUrl: string; orderId: string } | { error: string };

export const createCheckout = createServerFn({ method: "POST" })
  .validator((data: unknown) => CartInput.parse(data))
  .handler(async ({ data }): Promise<CheckoutResult> => {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { getRequest } = await import("@tanstack/react-start/server");
      const request = getRequest();
      const authHeader = request.headers.get("Authorization") ?? "";
      const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
      let userId: string | null = null;
      if (token) {
        const { data: authData } = await supabaseAdmin.auth.getUser(token);
        userId = authData.user?.id ?? null;
      }

      const ids = [...new Set(data.items.map((item) => item.productId))];
      const { data: products, error: prodError } = await supabaseAdmin
        .from("products")
        .select("id, name, price_cents, cost_cents, images, active, stock")
        .in("id", ids);
      if (prodError) throw new Error(prodError.message);

      const byId = new Map((products ?? []).map((product) => [product.id, product]));
      const lines = data.items.map((item) => {
        const product = byId.get(item.productId);
        if (!product || !product.active) throw new Error("Un producto ya no está disponible");
        if (product.stock < item.quantity) {
          throw new Error(`Solo quedan ${product.stock} unidades de ${product.name}`);
        }
        return {
          product_id: product.id,
          name: product.name,
          size: item.size,
          color: item.color,
          image: resolveProductImage(product.images?.[0]),
          unit_price_cents: product.price_cents,
          unit_cost_cents: product.cost_cents,
          quantity: item.quantity,
        };
      });

      const subtotal = lines.reduce(
        (total, line) => total + line.unit_price_cents * line.quantity,
        0,
      );
      const { data: settings } = await supabaseAdmin
        .from("store_settings")
        .select("*")
        .maybeSingle();
      const { data: zones } = await supabaseAdmin
        .from("delivery_zones")
        .select("name, price_cents, center_lat, center_lng, radius_km, active")
        .eq("active", true);
      const quote = quoteShipping({
        settings: { ...DEFAULT_SHIPPING, ...(settings ?? {}) } as ShippingSettings,
        zones: (zones ?? []) as DeliveryZone[],
        lat: data.customer.lat,
        lng: data.customer.lng,
        subtotalCents: subtotal,
      });
      if (quote.outOfRange) {
        return { error: "Tu ubicación está fuera de nuestra zona de reparto." };
      }
      const shipping = quote.cents;
      const total = subtotal + shipping;

      const { data: order, error: orderError } = await supabaseAdmin
        .from("orders")
        .insert({
          user_id: userId,
          customer_name: data.customer.name,
          phone: data.customer.phone,
          email: data.customer.email,
          address_line: data.customer.addressLine,
          address_reference: data.customer.addressReference,
          district: quote.zone || data.customer.district,
          lat: data.customer.lat,
          lng: data.customer.lng,
          subtotal_cents: subtotal,
          shipping_cents: shipping,
          total_cents: total,
          payment_provider: "mercadopago",
        })
        .select("id, order_number")
        .single();
      if (orderError || !order)
        throw new Error(orderError?.message ?? "No se pudo crear el pedido");

      const { error: itemsError } = await supabaseAdmin
        .from("order_items")
        .insert(lines.map((line) => ({ ...line, order_id: order.id })));
      if (itemsError) throw new Error(itemsError.message);

      const preference = await createPaymentPreference({
        orderId: order.id,
        orderNumber: Number(order.order_number),
        customerEmail: data.customer.email,
        origin: new URL(request.url).origin,
        items: [
          ...lines.map((line) => ({
            title: `${line.name}${line.size ? ` · Talla ${line.size}` : ""}`,
            quantity: line.quantity,
            unitPriceCents: line.unit_price_cents,
          })),
          ...(shipping > 0
            ? [{ title: "Delivery a domicilio", quantity: 1, unitPriceCents: shipping }]
            : []),
        ],
      });
      await supabaseAdmin
        .from("orders")
        .update({ provider_preference_id: preference.id })
        .eq("id", order.id);
      return { checkoutUrl: preference.checkoutUrl, orderId: order.id };
    } catch (error) {
      return { error: getPaymentErrorMessage(error) };
    }
  });

type OrderSummary =
  | {
      orderNumber: number;
      status: string;
      paymentStatus: string;
      totalCents: number;
      customerName: string;
      addressLine: string;
    }
  | { error: string };

export const confirmOrder = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z
      .object({
        orderId: z.string().uuid(),
        paymentId: z.string().max(80).optional(),
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<OrderSummary> => {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      if (data.paymentId && /^\d+$/.test(data.paymentId)) {
        const payment = await getPayment(data.paymentId);
        if (payment.external_reference !== data.orderId)
          throw new Error("El pago no corresponde al pedido");
        if (payment.status === "approved") {
          const { error } = await supabaseAdmin.rpc("confirm_paid_order", {
            _order_id: data.orderId,
            _payment_id: String(payment.id),
          });
          if (error) throw new Error(error.message);
        } else if (["rejected", "cancelled"].includes(payment.status)) {
          await supabaseAdmin
            .from("orders")
            .update({ payment_status: "fallido", provider_payment_id: String(payment.id) })
            .eq("id", data.orderId);
        }
      }

      const { data: order } = await supabaseAdmin
        .from("orders")
        .select("order_number, status, payment_status, total_cents, customer_name, address_line")
        .eq("id", data.orderId)
        .single();
      if (!order) throw new Error("Pedido no encontrado");
      return {
        orderNumber: Number(order.order_number),
        status: order.status,
        paymentStatus: order.payment_status,
        totalCents: order.total_cents,
        customerName: order.customer_name,
        addressLine: order.address_line,
      };
    } catch (error) {
      return { error: getPaymentErrorMessage(error) };
    }
  });
