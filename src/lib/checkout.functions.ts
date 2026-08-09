import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { resolveProductImage } from "@/lib/product-image";
import {
  DEFAULT_SHIPPING,
  quoteShipping,
  type DeliveryZone,
  type ShippingSettings,
} from "@/lib/shipping";
import type { Product, StoreSettings } from "@/lib/models";
import type { YapeConfig } from "@/lib/yape.server";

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

export const getYapeConfig = createServerFn({ method: "GET" }).handler(
  async (): Promise<YapeConfig> => {
    const { getYapeConfigServer } = await import("@/lib/yape.server");
    return getYapeConfigServer();
  },
);

type CheckoutResult =
  { orderId: string; orderNumber: number; totalCents: number } | { error: string };

export const createCheckout = createServerFn({ method: "POST" })
  .validator((data: unknown) => CartInput.parse(data))
  .handler(async ({ data }): Promise<CheckoutResult> => {
    try {
      const [{ query, withTransaction }, { getCurrentUserServer }, yape] = await Promise.all([
        import("@/lib/db.server"),
        import("@/lib/auth.server"),
        import("@/lib/yape.server"),
      ]);
      const yapeConfig = yape.getYapeConfigServer();
      if (!yapeConfig.configured) {
        return { error: "Falta configurar YAPE_PHONE en Render para recibir pagos." };
      }

      const user = await getCurrentUserServer();
      const ids = [...new Set(data.items.map((item) => item.productId))];
      const products = await query<Product>(
        "SELECT * FROM products WHERE id = ANY($1::uuid[]) AND active = true",
        [ids],
      );
      const byId = new Map(products.rows.map((product) => [product.id, product]));
      const lines = data.items.map((item) => {
        const product = byId.get(item.productId);
        if (!product) throw new Error("Un producto ya no está disponible.");
        if (product.stock < item.quantity) {
          throw new Error(`Solo quedan ${product.stock} unidades de ${product.name}.`);
        }
        return {
          product_id: product.id,
          name: product.name,
          size: item.size,
          color: item.color,
          image: resolveProductImage(product.images[0]),
          unit_price_cents: product.price_cents,
          unit_cost_cents: product.cost_cents,
          quantity: item.quantity,
        };
      });

      const subtotal = lines.reduce((sum, line) => sum + line.unit_price_cents * line.quantity, 0);
      const [settingsResult, zonesResult] = await Promise.all([
        query<StoreSettings>("SELECT * FROM store_settings WHERE id=true"),
        query<DeliveryZone>("SELECT * FROM delivery_zones WHERE active=true ORDER BY sort_order"),
      ]);
      const quote = quoteShipping({
        settings: { ...DEFAULT_SHIPPING, ...(settingsResult.rows[0] ?? {}) } as ShippingSettings,
        zones: zonesResult.rows,
        lat: data.customer.lat,
        lng: data.customer.lng,
        subtotalCents: subtotal,
      });
      if (quote.outOfRange) return { error: "Tu ubicación está fuera de nuestra zona de reparto." };
      const total = subtotal + quote.cents;

      const order = await withTransaction(async (client) => {
        const inserted = await client.query<{ id: string; order_number: number }>(
          `INSERT INTO orders
            (user_id, customer_name, phone, email, address_line, address_reference, district,
             lat, lng, subtotal_cents, shipping_cents, total_cents, payment_provider)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'yape_manual')
           RETURNING id, order_number::int`,
          [
            user?.id ?? null,
            data.customer.name,
            data.customer.phone,
            data.customer.email,
            data.customer.addressLine,
            data.customer.addressReference,
            quote.zone || data.customer.district,
            data.customer.lat,
            data.customer.lng,
            subtotal,
            quote.cents,
            total,
          ],
        );
        const created = inserted.rows[0];
        if (!created) throw new Error("No se pudo crear el pedido.");
        for (const line of lines) {
          await client.query(
            `INSERT INTO order_items
              (order_id, product_id, name, size, color, image, unit_price_cents, unit_cost_cents, quantity)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
            [
              created.id,
              line.product_id,
              line.name,
              line.size,
              line.color,
              line.image,
              line.unit_price_cents,
              line.unit_cost_cents,
              line.quantity,
            ],
          );
        }
        return created;
      });
      return { orderId: order.id, orderNumber: order.order_number, totalCents: total };
    } catch (error) {
      const { getServerErrorMessage } = await import("@/lib/yape.server");
      return { error: getServerErrorMessage(error) };
    }
  });

type PaymentNoticeResult = { orderId: string; orderNumber: number } | { error: string };

export const submitYapePayment = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z
      .object({
        orderId: z.string().uuid(),
        operationCode: z.string().trim().min(4).max(40),
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<PaymentNoticeResult> => {
    try {
      const { query } = await import("@/lib/db.server");
      const operationCode = data.operationCode.replace(/\s+/g, "").toUpperCase();
      const result = await query<{ id: string; order_number: number }>(
        `UPDATE orders
            SET payment_status='en_revision', status='pendiente', payment_provider='yape_manual',
                provider_payment_id=$2, updated_at=now()
          WHERE id=$1 AND payment_status IN ('pendiente','en_revision','rechazado')
          RETURNING id, order_number::int`,
        [data.orderId, operationCode],
      );
      const order = result.rows[0];
      if (!order) {
        const existing = await query<{ payment_status: string }>(
          "SELECT payment_status FROM orders WHERE id=$1",
          [data.orderId],
        );
        if (!existing.rows[0]) throw new Error("Pedido no encontrado.");
        if (existing.rows[0].payment_status === "pagado") {
          throw new Error("Este pedido ya está pagado.");
        }
        throw new Error("No se puede actualizar el pago de este pedido.");
      }
      return { orderId: order.id, orderNumber: order.order_number };
    } catch (error) {
      if (typeof error === "object" && error && "code" in error && error.code === "23505") {
        return { error: "Ese número de operación ya fue registrado en otro pedido." };
      }
      const { getServerErrorMessage } = await import("@/lib/yape.server");
      return { error: getServerErrorMessage(error) };
    }
  });

type OrderSummary =
  | {
      orderNumber: number;
      status: string;
      paymentStatus: string;
      paymentOperation: string | null;
      totalCents: number;
      customerName: string;
      addressLine: string;
      yape: YapeConfig;
    }
  | { error: string };

export const confirmOrder = createServerFn({ method: "POST" })
  .validator((data: unknown) => z.object({ orderId: z.string().uuid() }).parse(data))
  .handler(async ({ data }): Promise<OrderSummary> => {
    try {
      const [{ query }, { getYapeConfigServer }] = await Promise.all([
        import("@/lib/db.server"),
        import("@/lib/yape.server"),
      ]);
      const result = await query<{
        order_number: number;
        status: string;
        payment_status: string;
        provider_payment_id: string | null;
        total_cents: number;
        customer_name: string;
        address_line: string;
      }>(
        `SELECT order_number::int, status, payment_status, provider_payment_id, total_cents,
                customer_name, address_line
           FROM orders WHERE id=$1`,
        [data.orderId],
      );
      const order = result.rows[0];
      if (!order) throw new Error("Pedido no encontrado.");
      return {
        orderNumber: order.order_number,
        status: order.status,
        paymentStatus: order.payment_status,
        paymentOperation: order.provider_payment_id,
        totalCents: order.total_cents,
        customerName: order.customer_name,
        addressLine: order.address_line,
        yape: getYapeConfigServer(),
      };
    } catch (error) {
      const { getServerErrorMessage } = await import("@/lib/yape.server");
      return { error: getServerErrorMessage(error) };
    }
  });
