import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type {
  Category,
  DeliveryZone,
  Order,
  OrderItem,
  Product,
  StoreSettings,
} from "@/lib/models";

async function adminContext() {
  const [{ requireAdmin }, { query }] = await Promise.all([
    import("@/lib/auth.server"),
    import("@/lib/db.server"),
  ]);
  await requireAdmin();
  return { query };
}

async function attachItems(orders: Order[]): Promise<Order[]> {
  if (!orders.length) return [];
  const { query } = await import("@/lib/db.server");
  const items = await query<OrderItem>(
    "SELECT * FROM order_items WHERE order_id = ANY($1::uuid[]) ORDER BY id",
    [orders.map((order) => order.id)],
  );
  return orders.map((order) => ({
    ...order,
    order_items: items.rows.filter((item) => item.order_id === order.id),
  }));
}

const orderColumns = `id, order_number::int, user_id, customer_name, phone, email, address_line,
  address_reference, district, lat, lng, subtotal_cents, shipping_cents, total_cents, status,
  payment_status, payment_provider, provider_payment_id, stock_deducted_at, created_at, updated_at`;

export const getAdminOverview = createServerFn({ method: "GET" }).handler(async () => {
  const { query } = await adminContext();
  const [orders, products] = await Promise.all([
    query<Order>(
      `SELECT ${orderColumns} FROM orders WHERE payment_status = 'pagado' ORDER BY created_at`,
    ),
    query<Product>("SELECT * FROM products ORDER BY created_at DESC"),
  ]);
  return { orders: await attachItems(orders.rows), products: products.rows };
});

export const getAdminOrders = createServerFn({ method: "GET" }).handler(async () => {
  const { query } = await adminContext();
  const orders = await query<Order>(`SELECT ${orderColumns} FROM orders ORDER BY created_at DESC`);
  return attachItems(orders.rows);
});

export const updateOrderStatus = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(["pendiente", "confirmado", "en camino", "entregado", "cancelado"]),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { query } = await adminContext();
    await query("UPDATE orders SET status = $1, updated_at = now() WHERE id = $2", [
      data.status,
      data.id,
    ]);
    return { ok: true };
  });

export const reviewYapePayment = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        action: z.enum(["confirmar", "rechazar"]),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    await adminContext();
    const { withTransaction } = await import("@/lib/db.server");

    await withTransaction(async (client) => {
      const result = await client.query<{
        payment_status: string;
        stock_deducted_at: string | null;
      }>("SELECT payment_status, stock_deducted_at FROM orders WHERE id=$1 FOR UPDATE", [data.id]);
      const order = result.rows[0];
      if (!order) throw new Error("Pedido no encontrado.");

      if (data.action === "rechazar") {
        if (order.payment_status === "pagado") {
          throw new Error("Un pago ya confirmado no puede rechazarse desde esta opción.");
        }
        await client.query(
          `UPDATE orders SET payment_status='rechazado', status='cancelado', updated_at=now()
            WHERE id=$1`,
          [data.id],
        );
        return;
      }

      if (order.payment_status === "pagado") return;
      if (!order.stock_deducted_at) {
        const items = await client.query<{
          product_id: string;
          name: string;
          quantity: number;
        }>(
          `SELECT product_id, MIN(name) AS name, SUM(quantity)::int AS quantity
             FROM order_items
            WHERE order_id=$1 AND product_id IS NOT NULL
            GROUP BY product_id`,
          [data.id],
        );
        for (const item of items.rows) {
          const updated = await client.query(
            `UPDATE products SET stock=stock-$1, updated_at=now()
              WHERE id=$2 AND stock >= $1 RETURNING id`,
            [item.quantity, item.product_id],
          );
          if (!updated.rowCount) {
            throw new Error(`No hay stock suficiente de ${item.name}. Actualiza el inventario.`);
          }
        }
      }
      await client.query(
        `UPDATE orders SET payment_status='pagado', status='confirmado',
                stock_deducted_at=COALESCE(stock_deducted_at,now()), updated_at=now()
          WHERE id=$1`,
        [data.id],
      );
    });
    return { ok: true };
  });

export const getAdminProducts = createServerFn({ method: "GET" }).handler(async () => {
  const { query } = await adminContext();
  const [products, categories] = await Promise.all([
    query<Product>("SELECT * FROM products ORDER BY created_at DESC"),
    query<Category>("SELECT id, name, slug, sort_order FROM categories ORDER BY sort_order"),
  ]);
  return { products: products.rows, categories: categories.rows };
});

const productInput = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500),
  categoryId: z.string().uuid().nullable(),
  costCents: z.number().int().min(0).max(100_000_000),
  priceCents: z.number().int().min(0).max(100_000_000),
  compareAtCents: z.number().int().min(0).max(100_000_000).nullable(),
  stock: z.number().int().min(0).max(1_000_000),
  sizes: z.array(z.string().max(20)).max(30),
  colors: z.array(z.string().max(40)).max(30),
  image: z
    .string()
    .max(7_000_000)
    .refine(
      (value) => !value || /^data:image\/(jpeg|png|webp);base64,/.test(value),
      "Imagen inválida",
    ),
});

export const createProduct = createServerFn({ method: "POST" })
  .validator((input: unknown) => productInput.parse(input))
  .handler(async ({ data }) => {
    const { query } = await adminContext();
    const slug = `${data.name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")}-${Date.now().toString().slice(-6)}`;
    await query(
      `INSERT INTO products
        (name, slug, description, category_id, cost_cents, price_cents, compare_at_cents, stock, sizes, colors, images)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [
        data.name,
        slug,
        data.description,
        data.categoryId,
        data.costCents,
        data.priceCents,
        data.compareAtCents,
        data.stock,
        data.sizes,
        data.colors,
        data.image ? [data.image] : [],
      ],
    );
    return { ok: true };
  });

export const updateProductInventory = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        priceCents: z.number().int().min(0),
        costCents: z.number().int().min(0),
        stock: z.number().int().min(0),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { query } = await adminContext();
    await query(
      `UPDATE products SET price_cents=$1, cost_cents=$2, stock=$3, updated_at=now() WHERE id=$4`,
      [data.priceCents, data.costCents, data.stock, data.id],
    );
    return { ok: true };
  });

export const toggleProduct = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z.object({ id: z.string().uuid(), active: z.boolean() }).parse(input),
  )
  .handler(async ({ data }) => {
    const { query } = await adminContext();
    await query("UPDATE products SET active=$1, updated_at=now() WHERE id=$2", [
      data.active,
      data.id,
    ]);
    return { ok: true };
  });

export const getAdminDelivery = createServerFn({ method: "GET" }).handler(async () => {
  const { query } = await adminContext();
  const [settings, zones] = await Promise.all([
    query<StoreSettings>("SELECT * FROM store_settings WHERE id=true"),
    query<DeliveryZone>("SELECT * FROM delivery_zones ORDER BY sort_order, price_cents"),
  ]);
  return { settings: settings.rows[0] ?? null, zones: zones.rows };
});

const settingsInput = z.object({
  shipping_mode: z.enum(["fijo", "zona", "km"]),
  shipping_cents: z.number().int().min(0),
  free_shipping_threshold_cents: z.number().int().min(0),
  delivery_area: z.string().trim().min(2).max(120),
  store_lat: z.number().min(-90).max(90),
  store_lng: z.number().min(-180).max(180),
  per_km_cents: z.number().int().min(0),
  min_shipping_cents: z.number().int().min(0),
  max_km: z.number().min(0).max(1000),
});

export const updateDeliverySettings = createServerFn({ method: "POST" })
  .validator((input: unknown) => settingsInput.parse(input))
  .handler(async ({ data }) => {
    const { query } = await adminContext();
    await query(
      `UPDATE store_settings SET shipping_mode=$1, shipping_cents=$2,
       free_shipping_threshold_cents=$3, delivery_area=$4, store_lat=$5, store_lng=$6,
       per_km_cents=$7, min_shipping_cents=$8, max_km=$9, updated_at=now() WHERE id=true`,
      [
        data.shipping_mode,
        data.shipping_cents,
        data.free_shipping_threshold_cents,
        data.delivery_area,
        data.store_lat,
        data.store_lng,
        data.per_km_cents,
        data.min_shipping_cents,
        data.max_km,
      ],
    );
    return { ok: true };
  });

const zoneInput = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(2).max(100),
  price_cents: z.number().int().min(0),
  center_lat: z.number().min(-90).max(90),
  center_lng: z.number().min(-180).max(180),
  radius_km: z.number().min(0.1).max(1000),
  active: z.boolean(),
});

export const updateDeliveryZone = createServerFn({ method: "POST" })
  .validator((input: unknown) => zoneInput.parse(input))
  .handler(async ({ data }) => {
    const { query } = await adminContext();
    await query(
      `UPDATE delivery_zones SET name=$1, price_cents=$2, center_lat=$3, center_lng=$4,
       radius_km=$5, active=$6, updated_at=now() WHERE id=$7`,
      [
        data.name,
        data.price_cents,
        data.center_lat,
        data.center_lng,
        data.radius_km,
        data.active,
        data.id,
      ],
    );
    return { ok: true };
  });

export const addDeliveryZone = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z.object({ center_lat: z.number(), center_lng: z.number() }).parse(input),
  )
  .handler(async ({ data }) => {
    const { query } = await adminContext();
    await query(
      `INSERT INTO delivery_zones (name, price_cents, center_lat, center_lng, radius_km, active, sort_order)
       VALUES ('Nueva zona',700,$1,$2,3,true,(SELECT COALESCE(MAX(sort_order),0)+1 FROM delivery_zones))`,
      [data.center_lat, data.center_lng],
    );
    return { ok: true };
  });

export const deleteDeliveryZone = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    const { query } = await adminContext();
    await query("DELETE FROM delivery_zones WHERE id=$1", [data.id]);
    return { ok: true };
  });
