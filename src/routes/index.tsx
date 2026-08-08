import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CreditCard, MapPin, Truck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Footer, Header } from "@/components/store/Layout";
import { ProductCard } from "@/components/store/ProductCard";
import { Button } from "@/components/ui/button";
import heroBanner from "@/assets/hero-banner.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Vick Moda | Ropa con delivery a domicilio" },
      {
        name: "description",
        content:
          "Compra ropa para mujer, hombre y niños. Marca tu ubicación en el mapa y recibe tu pedido en casa. Pago seguro con tarjeta.",
      },
      { property: "og:title", content: "Vick Moda | Ropa con delivery a domicilio" },
      {
        property: "og:description",
        content: "Moda para toda la familia con delivery propio y pago seguro.",
      },
    ],
  }),
  component: Index,
});

function Index() {
  const { data: featured } = useQuery({
    queryKey: ["featured-products"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("slug, name, brand, price_cents, compare_at_cents, images")
        .eq("active", true)
        .eq("featured", true)
        .limit(8);
      if (error) throw error;
      return data;
    },
  });

  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("categories")
        .select("name, slug")
        .order("sort_order");
      if (error) throw error;
      return data;
    },
  });

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <section className="relative overflow-hidden bg-secondary">
        <div className="mx-auto grid max-w-7xl items-center gap-6 px-4 py-10 md:grid-cols-2">
          <div>
            <span className="inline-block bg-sale px-3 py-1 text-xs font-bold uppercase tracking-wide text-sale-foreground">
              Nueva temporada
            </span>
            <h1 className="mt-4 text-4xl leading-tight text-foreground md:text-6xl">
              Hasta <span className="text-primary">40% dcto</span> en toda la colección
            </h1>
            <p className="mt-4 max-w-md text-muted-foreground">
              Elige tu ropa, marca tu ubicación exacta en el mapa y nuestros deliveristas te lo
              llevan a la puerta de tu casa.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link to="/catalogo">Ver catálogo</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/catalogo" search={{ oferta: true }}>
                  Ver ofertas
                </Link>
              </Button>
            </div>
          </div>
          <img
            src={heroBanner}
            alt="Modelos usando prendas de la nueva colección Vick Moda"
            width={1600}
            height={900}
            className="h-64 w-full rounded-md object-cover md:h-96"
          />
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-4 px-4 py-8 sm:grid-cols-3">
        {[
          { icon: MapPin, title: "Ubicación en el mapa", text: "Marca tu casa antes de pagar" },
          { icon: Truck, title: "Delivery propio", text: "Entrega en Tarapoto y alrededores" },
          { icon: CreditCard, title: "Pago seguro", text: "Elige tarjeta o Yape" },
        ].map((f) => (
          <div key={f.title} className="flex items-center gap-3 border border-border bg-card p-4">
            <f.icon className="h-6 w-6 text-primary" />
            <div>
              <p className="text-sm font-semibold">{f.title}</p>
              <p className="text-xs text-muted-foreground">{f.text}</p>
            </div>
          </div>
        ))}
      </section>

      <section className="mx-auto max-w-7xl px-4">
        <h2 className="text-2xl">Compra por categoría</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {categories?.map((c) => (
            <Link
              key={c.slug}
              to="/catalogo"
              search={{ categoria: c.slug }}
              className="border border-border bg-card p-6 text-center text-sm font-semibold transition-colors hover:border-primary hover:text-primary"
            >
              {c.name}
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10">
        <div className="flex items-end justify-between">
          <h2 className="text-2xl">Destacados de la semana</h2>
          <Link to="/catalogo" className="text-sm text-primary underline">
            Ver todo
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          {featured?.map((p) => (
            <ProductCard key={p.slug} product={p} />
          ))}
        </div>
      </section>

      <Footer />
    </div>
  );
}
