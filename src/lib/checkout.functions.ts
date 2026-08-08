import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createStripeClient, getStripeErrorMessage } from "@/lib/stripe.server";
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

type CheckoutResult = { clientSecret: string; orderId: string } | { error: string };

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


      const ids = [...new Set(data.items.map((i) => i.productId))];
      const { data: products, error: prodError } = await supabaseAdmin
        .from("products")
        .select("id, name, price_cents, images, active, stock")
        .in("id", ids);
      if (prodError) throw new Error(prodError.message);

      const byId = new Map((products ?? []).map((p) => [p.id, p]));
      const lines = data.items.map((item) => {
        const product = byId.get(item.productId);
        if (!product || !product.active) throw new Error("Un producto ya no está disponible");
        return {
          product_id: product.id,
          name: product.name,
          size: item.size,
          color: item.color,
          image: resolveProductImage(product.images?.[0]),
          unit_price_cents: product.price_cents,
          quantity: item.quantity,
        };
      });

      const subtotal = lines.reduce((acc, l) => acc + l.unit_price_cents * l.quantity, 0);

      const { data: settings } = await supabaseAdmin.from("store_settings").select("*").maybeSingle();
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
        return {
          error:
            "Tu ubicación está fuera de nuestra zona de reparto en Tarapoto. Escríbenos por WhatsApp para coordinar la entrega.",
        };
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
        })
        .select("id, order_number")
        .single();
      if (orderError || !order) throw new Error(orderError?.message ?? "No se pudo crear el pedido");

      const { error: itemsError } = await supabaseAdmin
        .from("order_items")
        .insert(lines.map((l) => ({ ...l, order_id: order.id })));
      if (itemsError) throw new Error(itemsError.message);

      const stripe = createStripeClient();
      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        ui_mode: "embedded_page",
        return_url: `${new URL(request.url).origin}/pedido?session_id={CHECKOUT_SESSION_ID}`,
        customer_email: data.customer.email,
        line_items: [
          ...lines.map((l) => ({
            price_data: {
              currency: "pen",
              product_data: {
                name: `${l.name}${l.size ? ` · Talla ${l.size}` : ""}`,
              },
              unit_amount: l.unit_price_cents,
            },
            quantity: l.quantity,
          })),
          ...(shipping > 0
            ? [
                {
                  price_data: {
                    currency: "pen",
                    product_data: { name: "Delivery a domicilio" },
                    unit_amount: shipping,
                  },
                  quantity: 1,
                },
              ]
            : []),
        ],
        payment_intent_data: {
          description: `Pedido #${order.order_number} · Vick Moda`,
        },
        metadata: { order_id: order.id, order_number: String(order.order_number) },
      });

      await supabaseAdmin
        .from("orders")
        .update({ stripe_session_id: session.id })
        .eq("id", order.id);

      if (!session.client_secret) throw new Error("Stripe no devolvió el secreto de Checkout");
      return { clientSecret: session.client_secret, orderId: order.id };
    } catch (error) {
      return { error: getStripeErrorMessage(error) };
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
  .validator((data: unknown) => z.object({ sessionId: z.string().min(10).max(200) }).parse(data))
  .handler(async ({ data }): Promise<OrderSummary> => {
    try {
      const stripe = createStripeClient();
      const session = await stripe.checkout.sessions.retrieve(data.sessionId);
      const orderId = session.metadata?.["order_id"];
      if (!orderId) throw new Error("Pedido no encontrado");

      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const paid = session.payment_status !== "unpaid";
      if (paid) {
        await supabaseAdmin
          .from("orders")
          .update({ payment_status: "pagado", status: "confirmado" })
          .eq("id", orderId)
          .eq("payment_status", "pendiente");
      }

      const { data: order } = await supabaseAdmin
        .from("orders")
        .select("order_number, status, payment_status, total_cents, customer_name, address_line")
        .eq("id", orderId)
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
      return { error: getStripeErrorMessage(error) };
    }
  });
