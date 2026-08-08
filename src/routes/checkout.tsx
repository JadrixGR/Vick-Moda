import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { EmbeddedCheckoutProvider, EmbeddedCheckout } from "@stripe/react-stripe-js";
import { Loader2, MapPin } from "lucide-react";
import { Footer, Header } from "@/components/store/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MapPicker, type PickedLocation } from "@/components/checkout/MapPicker";
import { useCart } from "@/lib/cart";
import { soles } from "@/lib/format";
import { getStripe, getStripeEnvironment } from "@/lib/stripe";
import { createCheckout } from "@/lib/checkout.functions";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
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
        content: "Marca tu ubicación en el mapa y paga de forma segura con tarjeta.",
      },
      { property: "og:title", content: "Datos de entrega y pago | Vick Moda" },
      { property: "og:description", content: "Checkout con ubicación en mapa y pago con tarjeta." },
    ],
  }),
  component: Checkout,
});

function TestBanner() {
  const token = import.meta.env["VITE_PAYMENTS_CLIENT_TOKEN"];
  if (!token) {
    return (
      <div className="bg-destructive px-4 py-2 text-center text-sm text-destructive-foreground">
        Los pagos en producción aún no están activados.
      </div>
    );
  }
  if (token.startsWith("pk_test_")) {
    return (
      <div className="bg-accent px-4 py-2 text-center text-sm text-accent-foreground">
        Modo de prueba: usa la tarjeta 4242 4242 4242 4242 para simular un pago.
      </div>
    );
  }
  return null;
}

function Checkout() {
  const { items, subtotalCents } = useCart();
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    addressLine: "",
    addressReference: "",
  });
  const [location, setLocation] = useState<PickedLocation | null>(null);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const { data: shippingConfig } = useQuery({
    queryKey: ["shipping-config"],
    queryFn: async () => {
      const [settingsRes, zonesRes] = await Promise.all([
        supabase.from("store_settings").select("*").maybeSingle(),
        supabase
          .from("delivery_zones")
          .select("name, price_cents, center_lat, center_lng, radius_km, active")
          .eq("active", true),
      ]);
      return {
        settings: { ...DEFAULT_SHIPPING, ...(settingsRes.data ?? {}) } as ShippingSettings,
        zones: (zonesRes.data ?? []) as DeliveryZone[],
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
      const result = await createCheckout({
        data: {
          environment: getStripeEnvironment(),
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
          returnUrl: `${window.location.origin}/pedido?session_id={CHECKOUT_SESSION_ID}`,
        },
      });
      if ("error" in result) throw new Error(result.error);
      setClientSecret(result.clientSecret);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo iniciar el pago");
    } finally {
      setLoading(false);
    }
  };

  if (items.length === 0 && !clientSecret) {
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
      <TestBanner />
      <Header />
      <div className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-3xl">Finalizar compra</h1>

        {clientSecret ? (
          <div className="mt-6">
            <EmbeddedCheckoutProvider stripe={getStripe()} options={{ clientSecret }}>
              <EmbeddedCheckout />
            </EmbeddedCheckoutProvider>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 grid gap-8 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <section className="border border-border bg-card p-5">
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

              <section className="border border-border bg-card p-5">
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
                  <li key={`${i.productId}${i.size}${i.color}`} className="flex justify-between gap-2">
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
                  <dt className="text-muted-foreground">
                    {location ? quote.label : "Delivery"}
                  </dt>
                  <dd>
                    {!location
                      ? "Marca tu ubicación"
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
              {quote.outOfRange ? (
                <p className="mt-3 border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                  Tu ubicación está fuera de nuestra zona de reparto. Escríbenos por WhatsApp al +51
                  999 999 999 para coordinar la entrega.
                </p>
              ) : null}
              <Button
                type="submit"
                size="lg"
                className="mt-5 w-full"
                disabled={loading || quote.outOfRange}
              >
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Ir a pagar
              </Button>
            </aside>
          </form>
        )}
      </div>
      <Footer />
    </div>
  );
}
