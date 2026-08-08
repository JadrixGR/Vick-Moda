export type ShippingSettings = {
  shipping_mode: string;
  shipping_cents: number;
  free_shipping_threshold_cents: number;
  store_lat: number;
  store_lng: number;
  per_km_cents: number;
  min_shipping_cents: number;
  max_km: number;
  delivery_area?: string;
};

export type DeliveryZone = {
  id?: string;
  name: string;
  price_cents: number;
  center_lat: number;
  center_lng: number;
  radius_km: number;
  active?: boolean;
};

export const DEFAULT_SHIPPING: ShippingSettings = {
  shipping_mode: "zona",
  shipping_cents: 500,
  free_shipping_threshold_cents: 15000,
  store_lat: -6.4869,
  store_lng: -76.3653,
  per_km_cents: 150,
  min_shipping_cents: 400,
  max_km: 15,
  delivery_area: "Tarapoto, San Martín",
};

export function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export type ShippingQuote = {
  cents: number;
  label: string;
  zone: string;
  km: number | null;
  outOfRange: boolean;
  freeApplied: boolean;
};

export function quoteShipping(input: {
  settings: ShippingSettings;
  zones: DeliveryZone[];
  lat: number | null;
  lng: number | null;
  subtotalCents: number;
}): ShippingQuote {
  const s = input.settings;
  const hasPoint = input.lat != null && input.lng != null;
  const km = hasPoint
    ? Math.round(
        haversineKm(s.store_lat, s.store_lng, input.lat as number, input.lng as number) * 10,
      ) / 10
    : null;

  let cents = s.shipping_cents;
  let zone = "";
  let outOfRange = false;
  let label = "Delivery";

  if (s.shipping_mode === "zona") {
    if (hasPoint) {
      const match = input.zones
        .filter((z) => z.active !== false)
        .map((z) => ({
          z,
          d: haversineKm(z.center_lat, z.center_lng, input.lat as number, input.lng as number),
        }))
        .filter((c) => c.d <= Number(c.z.radius_km))
        .sort((a, b) => Number(a.z.radius_km) - Number(b.z.radius_km))[0];
      if (match) {
        cents = match.z.price_cents;
        zone = match.z.name;
        label = `Delivery · ${match.z.name}`;
      } else {
        outOfRange = true;
        cents = s.shipping_cents;
        label = "Fuera de la zona de reparto";
      }
    }
  } else if (s.shipping_mode === "km") {
    if (hasPoint && km != null) {
      if (km > Number(s.max_km)) {
        outOfRange = true;
        label = "Fuera del radio de reparto";
      }
      cents = Math.max(s.min_shipping_cents, Math.round(km * s.per_km_cents));
      label = outOfRange ? label : `Delivery · ${km} km`;
    }
  } else {
    label = "Delivery";
  }

  const freeApplied =
    s.free_shipping_threshold_cents > 0 &&
    input.subtotalCents >= s.free_shipping_threshold_cents &&
    !outOfRange;
  if (freeApplied) cents = 0;

  return { cents, label, zone, km, outOfRange, freeApplied };
}
