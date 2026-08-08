import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { hasDatabaseConnection, SEED_CATEGORIES, SEED_PRODUCTS } from "@/lib/catalog-seed";
import { DEFAULT_DELIVERY_ZONES, DEFAULT_SHIPPING } from "@/lib/shipping";
import type {
  Category,
  DeliveryZone,
  Order,
  OrderItem,
  Product,
  StoreSettings,
} from "@/lib/models";

export const getCategories = createServerFn({ method: "GET" }).handler(async () => {
  if (!hasDatabaseConnection()) return SEED_CATEGORIES;
  const { query } = await import("@/lib/db.server");
  const result = await query<Category>(
    "SELECT id, name, slug, sort_order FROM categories ORDER BY sort_order",
  );
  return result.rows;
});

export const getFeaturedProducts = createServerFn({ method: "GET" }).handler(async () => {
  if (!hasDatabaseConnection()) return SEED_PRODUCTS.filter((product) => product.featured);
  const { query } = await import("@/lib/db.server");
  const result = await query<Product>(
    `SELECT * FROM products WHERE active = true AND featured = true ORDER BY created_at DESC LIMIT 8`,
  );
  return result.rows;
});

export const getCatalogProducts = createServerFn({ method: "GET" })
  .validator((input: unknown) =>
    z
      .object({ category: z.string().max(80).optional(), offer: z.boolean().optional() })
      .parse(input),
  )
  .handler(async ({ data }) => {
    if (!hasDatabaseConnection()) {
      return SEED_PRODUCTS.filter(
        (product) =>
          (!data.category || product.category_slug === data.category) &&
          (!data.offer || product.compare_at_cents !== null),
      );
    }
    const { query } = await import("@/lib/db.server");
    const conditions = ["p.active = true"];
    const values: unknown[] = [];
    if (data.category) {
      values.push(data.category);
      conditions.push(`c.slug = $${values.length}`);
    }
    if (data.offer) conditions.push("p.compare_at_cents IS NOT NULL");
    const result = await query<Product>(
      `SELECT p.*, c.slug AS category_slug, c.name AS category_name
         FROM products p LEFT JOIN categories c ON c.id = p.category_id
        WHERE ${conditions.join(" AND ")} ORDER BY p.created_at DESC`,
      values,
    );
    return result.rows;
  });

export const getProductBySlug = createServerFn({ method: "GET" })
  .validator((input: unknown) => z.object({ slug: z.string().min(1).max(160) }).parse(input))
  .handler(async ({ data }) => {
    if (!hasDatabaseConnection()) {
      return SEED_PRODUCTS.find((product) => product.slug === data.slug) ?? null;
    }
    const { query } = await import("@/lib/db.server");
    const result = await query<Product>(
      "SELECT * FROM products WHERE slug = $1 AND active = true",
      [data.slug],
    );
    return result.rows[0] ?? null;
  });

export const getShippingConfig = createServerFn({ method: "GET" }).handler(async () => {
  if (!hasDatabaseConnection()) {
    return {
      settings: DEFAULT_SHIPPING as StoreSettings,
      zones: DEFAULT_DELIVERY_ZONES.map((zone, index) => ({
        ...zone,
        id: zone.id!,
        active: zone.active !== false,
        sort_order: index + 1,
      })) as DeliveryZone[],
    };
  }
  const { query } = await import("@/lib/db.server");
  const [settings, zones] = await Promise.all([
    query<StoreSettings>("SELECT * FROM store_settings WHERE id = true"),
    query<DeliveryZone>("SELECT * FROM delivery_zones WHERE active = true ORDER BY sort_order"),
  ]);
  return { settings: settings.rows[0] ?? null, zones: zones.rows };
});

export const getMyOrders = createServerFn({ method: "GET" }).handler(async () => {
  const { requireUser } = await import("@/lib/auth.server");
  const { query } = await import("@/lib/db.server");
  const user = await requireUser();
  const orders = await query<Order>(
    `SELECT id, order_number::int, user_id, customer_name, phone, email, address_line,
            address_reference, district, lat, lng, subtotal_cents, shipping_cents, total_cents,
            status, payment_status, payment_provider, provider_payment_id, stock_deducted_at,
            created_at, updated_at
       FROM orders WHERE user_id = $1 ORDER BY created_at DESC`,
    [user.id],
  );
  if (!orders.rows.length) return [];
  const items = await query<OrderItem>(
    "SELECT * FROM order_items WHERE order_id = ANY($1::uuid[]) ORDER BY id",
    [orders.rows.map((order) => order.id)],
  );
  return orders.rows.map((order) => ({
    ...order,
    order_items: items.rows.filter((item) => item.order_id === order.id),
  }));
});
