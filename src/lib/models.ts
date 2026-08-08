export type User = {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role: "admin" | "customer";
};

export type Category = { id: string; name: string; slug: string; sort_order: number };

export type Product = {
  id: string;
  name: string;
  slug: string;
  description: string;
  brand: string;
  category_id: string | null;
  category_slug?: string | null;
  category_name?: string | null;
  price_cents: number;
  compare_at_cents: number | null;
  cost_cents: number;
  images: string[];
  sizes: string[];
  colors: string[];
  stock: number;
  featured: boolean;
  active: boolean;
  created_at: string;
  updated_at: string;
};

export type StoreSettings = {
  shipping_mode: string;
  shipping_cents: number;
  free_shipping_threshold_cents: number;
  delivery_area: string;
  store_lat: number;
  store_lng: number;
  per_km_cents: number;
  min_shipping_cents: number;
  max_km: number;
  updated_at?: string;
};

export type DeliveryZone = {
  id: string;
  name: string;
  price_cents: number;
  center_lat: number;
  center_lng: number;
  radius_km: number;
  active: boolean;
  sort_order: number;
};

export type OrderItem = {
  id: string;
  order_id: string;
  product_id: string | null;
  name: string;
  size: string;
  color: string;
  image: string;
  unit_price_cents: number;
  unit_cost_cents: number;
  quantity: number;
};

export type Order = {
  id: string;
  order_number: number;
  user_id: string | null;
  customer_name: string;
  phone: string;
  email: string;
  address_line: string;
  address_reference: string;
  district: string;
  lat: number;
  lng: number;
  subtotal_cents: number;
  shipping_cents: number;
  total_cents: number;
  status: string;
  payment_status: string;
  payment_provider: string;
  provider_payment_id: string | null;
  stock_deducted_at: string | null;
  created_at: string;
  updated_at: string;
  order_items?: OrderItem[];
};
