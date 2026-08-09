import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2, MapPin, Smartphone } from "lucide-react";
import { Footer, Header } from "@/components/store/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MapPicker, type PickedLocation } from "@/components/checkout/MapPicker";
import { useCart } from "@/lib/cart";
import { soles } from "@/lib/format";
import { createCheckout, getYapeConfig } from "@/lib/checkout.functions";
import { useQuery } from "@tanstack/react-query";
import { getShippingConfig } from "@/lib/storefront.functions";
import {
  DEFAULT_SHIPPING,
  quoteShipping,
  type DeliveryZone,
  type ShippingSettings,
} from "@/lib/shipping";

export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { title: "Datos de entrega y pago | Vick Moda" },
      {
        name: "description",
        content: "Marca tu ubicación, registra tu pedido y paga por Yape.",
      },
      { property: "og:title", content: "Datos de entrega y pago | Vick Moda" },
      { property: "og:description", content: "Checkout con mapa y pago por Yape." },
    ],
  }),
  component: Checkout,
});

function Checkout() {
  const { items, subtotalCents, clear } = useCart();
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    addressLine: "",
    addressReference: "",
  });
  const [location, setLocation] = useState<PickedLocation | null>(null);
  const [loading, setLoading] = useState(false);

  const { data: yapeConfig, isPending: yapePending } = useQuery({
    queryKey: ["yape-config"],
    queryFn: () => getYapeConfig(),
  });

  const {
    data: shippingConfig,
    isPending: shippingPending,
    isError: shippingError,
  } = useQuery({
    queryKey: ["shipping-config"],
    queryFn: async () => {
      const config = await getShippingConfig();
      return {
        settings: { ...DEFAULT_SHIPPING, ...(config.settings ?? {}) } as ShippingSettings,
        zones: config.zones as DeliveryZone[],
      };
    },
  });

  const quote = quoteShipping({
    settings: shippingConfig?.settings ?? DEFAULT_SHIPPING,
    zones: shippingConfig?.zones ?? [],
    lat: location?.lat ?? null,
    lng: location?.lng ?? null,
    subtotalCents,
  });
  const shipping = quote.cents;
  const total = subtotalCents + shipping;
  const deliveryReady = Boolean(shippingConfig) && !shippingError;
  const locationOutOfRange = deliveryReady && quote.outOfRange;

  const onLocation = (loc: PickedLocation) => {
    setLocation(loc);
    setForm((f) => ({ ...f, addressLine: f.addressLine || loc.address }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!location) {
      toast.error("Marca tu ubicación en el mapa antes de pagar");
      return;
    }
    setLoading(true);
    try {
      const order = await createCheckout({
        data: {
          customer: {
            name: form.name.trim(),
            phone: form.phone.trim(),
            email: form.email.trim(),
            addressLine: form.addressLine.trim(),
            addressReference: form.addressReference.trim(),
            district: location.district,
            lat: location.lat,
            lng: location.lng,
          },
          items: items.map((i) => ({
            productId: i.productId,
            size: i.size,
            color: i.color,
            quantity: i.quantity,
          })),
        },
      });
      if ("error" in order) throw new Error(order.error);
      clear();
      window.location.assign(`/pedido?external_reference=${encodeURIComponent(order.orderId)}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo iniciar el pago");
    } finally {
      setLoading(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="mx-auto max-w-3xl px-4 py-16 text-center">
          <h1 className="text-2xl">Tu carrito está vacío</h1>
          <Button asChild className="mt-4">
            <Link to="/catalogo">Ir al catálogo</Link>
          </Button>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="mx-auto min-w-0 max-w-5xl overflow-x-hidden px-4 py-8">
        <h1 className="text-3xl">Finalizar compra</h1>

        <form onSubmit={submit} className="mt-6 grid min-w-0 gap-8 lg:grid-cols-3">
          <div className="min-w-0 space-y-6 lg:col-span-2">
            <section className="min-w-0 overflow-hidden border border-border bg-card p-4 sm:p-5">
              <h2 className="text-xl">1. Tus datos</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="name">Nombre y apellido</Label>
                  <Input
                    id="name"
                    required
                    maxLength={80}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="phone">Celular</Label>
                  <Input
                    id="phone"
                    required
                    maxLength={20}
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="email">Correo electrónico</Label>
                  <Input
                    id="email"
                    type="email"
                    required
                    maxLength={120}
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
              </div>
            </section>

            <section className="min-w-0 overflow-hidden border border-border bg-card p-4 sm:p-5">
              <h2 className="flex items-center gap-2 text-xl">
                <MapPin className="h-5 w-5 text-primary" /> 2. ¿Dónde te lo dejamos?
              </h2>
              <div className="mt-4">
                <MapPicker value={location} onChange={onLocation} />
              </div>
              <div className="mt-4 grid gap-4">
                <div>
                  <Label htmlFor="address">Dirección</Label>
                  <Input
                    id="address"
                    required
                    maxLength={200}
                    value={form.addressLine}
                    onChange={(e) => setForm({ ...form, addressLine: e.target.value })}
                    placeholder="Av. Los Álamos 123, Dpto 402"
                  />
                </div>
                <div>
                  <Label htmlFor="reference">Referencia para el deliverista</Label>
                  <Textarea
                    id="reference"
                    maxLength={200}
                    value={form.addressReference}
                    onChange={(e) => setForm({ ...form, addressReference: e.target.value })}
                    placeholder="Portón negro, al costado de la bodega"
                  />
                </div>
              </div>
            </section>
          </div>

          <aside className="h-fit border border-border bg-card p-5">
            <h2 className="text-xl">Resumen</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {items.map((i) => (
                <li
                  key={`${i.productId}${i.size}${i.color}`}
                  className="flex justify-between gap-2"
                >
                  <span className="text-muted-foreground">
                    {i.quantity}× {i.name}
                  </span>
                  <span>{soles(i.priceCents * i.quantity)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-2 border-t border-border pt-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd>{soles(subtotalCents)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">{location ? quote.label : "Delivery"}</dt>
                <dd>
                  {!location
                    ? "Marca tu ubicación"
                    : shippingPending
                      ? "Calculando…"
                      : shippingError
                        ? "No disponible"
                        : quote.outOfRange
                          ? "—"
                          : shipping === 0
                            ? "Gratis"
                            : soles(shipping)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-border pt-2 text-base font-bold">
                <dt>Total</dt>
                <dd>{soles(total)}</dd>
              </div>
            </dl>
            {shippingError ? (
              <p className="mt-3 border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                No se pudo cargar la configuración del delivery. Actualiza la página para volver a
                intentarlo.
              </p>
            ) : null}
            {locationOutOfRange ? (
              <p className="mt-3 border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                Tu ubicación está fuera de nuestra zona de reparto. Escríbenos por WhatsApp para
                coordinar una entrega especial.
              </p>
            ) : null}
            {yapeConfig && !yapeConfig.configured ? (
              <p className="mt-3 border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                El pago por Yape todavía no está configurado. La administradora debe agregar
                YAPE_PHONE en Render.
              </p>
            ) : null}
            <Button
              type="submit"
              size="lg"
              className="mt-5 w-full"
              disabled={
                loading ||
                yapePending ||
                !yapeConfig?.configured ||
                !location ||
                !deliveryReady ||
                locationOutOfRange
              }
            >
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              <Smartphone className="mr-2 h-4 w-4" /> Registrar pedido y pagar con Yape
            </Button>
            <p className="mt-3 text-center text-xs text-muted-foreground">
              Primero registraremos el pedido. Después verás el número, el QR opcional y los pasos
              para enviar la constancia por WhatsApp.
            </p>
          </aside>
        </form>
      </div>
      <Footer />
    </div>
  );
}
