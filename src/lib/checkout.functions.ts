import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createCulqiCharge, getCulqiErrorMessage } from "@/lib/culqi.server";
import { resolveProductImage } from "@/lib/product-image";
import {
  DEFAULT_SHIPPING,
  quoteShipping,
  type DeliveryZone,
  type ShippingSettings,
} from "@/lib/shipping";
import type { Product, StoreSettings } from "@/lib/models";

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

type CheckoutResult =
  { orderId: string; totalCents: number; customerEmail: string } | { error: string };

export const createCheckout = createServerFn({ method: "POST" })
  .validator((data: unknown) => CartInput.parse(data))
  .handler(async ({ data }): Promise<CheckoutResult> => {
    try {
      const [{ query, withTransaction }, { getCurrentUserServer }] = await Promise.all([
        import("@/lib/db.server"),
        import("@/lib/auth.server"),
      ]);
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
        const inserted = await client.query<{ id: string }>(
          `INSERT INTO orders
            (user_id, customer_name, phone, email, address_line, address_reference, district,
             lat, lng, subtotal_cents, shipping_cents, total_cents, payment_provider)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'culqi') RETURNING id`,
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
        const orderId = inserted.rows[0]?.id;
        if (!orderId) throw new Error("No se pudo crear el pedido.");
        for (const line of lines) {
          await client.query(
            `INSERT INTO order_items
              (order_id, product_id, name, size, color, image, unit_price_cents, unit_cost_cents, quantity)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
            [
              orderId,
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
        return { id: orderId };
      });
      return { orderId: order.id, totalCents: total, customerEmail: data.customer.email };
    } catch (error) {
      return { error: getCulqiErrorMessage(error) };
    }
  });

type PaymentResult = { orderId: string; chargeId: string } | { error: string };

export const processCulqiPayment = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z
      .object({
        orderId: z.string().uuid(),
        tokenId: z.string().regex(/^(tkn|ype)_(test|live)_[A-Za-z0-9]+$/),
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<PaymentResult> => {
    const { query, withTransaction } = await import("@/lib/db.server");
    try {
      const claimed = await query<{
        id: string;
        order_number: number;
        email: string;
        total_cents: number;
      }>(
        `UPDATE orders SET payment_status='procesando', updated_at=now()
          WHERE id=$1 AND (payment_status='pendiente' OR
                (payment_status='procesando' AND updated_at < now() - interval '5 minutes'))
        RETURNING id, order_number::int, email, total_cents`,
        [data.orderId],
      );
      const order = claimed.rows[0];
      if (!order) {
        const existing = await query<{ payment_status: string }>(
          "SELECT payment_status FROM orders WHERE id=$1",
          [data.orderId],
        );
        if (!existing.rows[0]) throw new Error("Pedido no encontrado.");
        if (existing.rows[0].payment_status === "pagado")
          throw new Error("Este pedido ya fue pagado.");
        throw new Error("El pago de este pedido ya se está procesando. Espera un momento.");
      }

      let charge;
      try {
        charge = await createCulqiCharge({
          amountCents: order.total_cents,
          email: order.email,
          sourceId: data.tokenId,
          orderId: order.id,
          orderNumber: order.order_number,
        });
      } catch (error) {
        await query(
          "UPDATE orders SET payment_status='pendiente', updated_at=now() WHERE id=$1 AND payment_status='procesando'",
          [order.id],
        );
        throw error;
      }

      await withTransaction(async (client) => {
        const locked = await client.query<{ stock_deducted_at: string | null }>(
          "SELECT stock_deducted_at FROM orders WHERE id=$1 FOR UPDATE",
          [order.id],
        );
        if (!locked.rows[0]) throw new Error("Pedido no encontrado.");
        if (!locked.rows[0].stock_deducted_at) {
          const items = await client.query<{ product_id: string; quantity: number }>(
            `SELECT product_id, SUM(quantity)::int AS quantity FROM order_items
              WHERE order_id=$1 AND product_id IS NOT NULL GROUP BY product_id`,
            [order.id],
          );
          for (const item of items.rows) {
            await client.query(
              "UPDATE products SET stock=GREATEST(0,stock-$1), updated_at=now() WHERE id=$2",
              [item.quantity, item.product_id],
            );
          }
        }
        await client.query(
          `UPDATE orders SET payment_status='pagado', status='confirmado', provider_payment_id=$1,
           stock_deducted_at=COALESCE(stock_deducted_at,now()), updated_at=now() WHERE id=$2`,
          [charge.id, order.id],
        );
      });
      return { orderId: order.id, chargeId: charge.id };
    } catch (error) {
      return { error: getCulqiErrorMessage(error) };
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
  .validator((data: unknown) => z.object({ orderId: z.string().uuid() }).parse(data))
  .handler(async ({ data }): Promise<OrderSummary> => {
    try {
      const { query } = await import("@/lib/db.server");
      const result = await query<{
        order_number: number;
        status: string;
        payment_status: string;
        total_cents: number;
        customer_name: string;
        address_line: string;
      }>(
        `SELECT order_number::int, status, payment_status, total_cents, customer_name, address_line
         FROM orders WHERE id=$1`,
        [data.orderId],
      );
      const order = result.rows[0];
      if (!order) throw new Error("Pedido no encontrado.");
      return {
        orderNumber: order.order_number,
        status: order.status,
        paymentStatus: order.payment_status,
        totalCents: order.total_cents,
        customerName: order.customer_name,
        addressLine: order.address_line,
      };
    } catch (error) {
      return { error: getCulqiErrorMessage(error) };
    }
  });
