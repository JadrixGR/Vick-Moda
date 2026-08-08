import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Footer, Header } from "@/components/store/Layout";
import { ProductCard } from "@/components/store/ProductCard";
import { Input } from "@/components/ui/input";

type Search = { categoria?: string | undefined; oferta?: boolean | undefined };

export const Route = createFileRoute("/catalogo")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    categoria: typeof search["categoria"] === "string" ? search["categoria"] : undefined,
    oferta: search["oferta"] === true || search["oferta"] === "true" ? true : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Catálogo de ropa | Vick Moda" },
      {
        name: "description",
        content: "Explora vestidos, casacas, chompas y polos con descuentos y delivery a domicilio.",
      },
      { property: "og:title", content: "Catálogo de ropa | Vick Moda" },
      { property: "og:description", content: "Toda la colección Vick Moda en un solo lugar." },
    ],
  }),
  component: Catalogo,
});

function Catalogo() {
  const { categoria, oferta } = Route.useSearch();
  const [term, setTerm] = useState("");

  const { data: products, isLoading } = useQuery({
    queryKey: ["catalog", categoria, oferta],
    queryFn: async () => {
      let query = supabase
        .from("products")
        .select("slug, name, brand, price_cents, compare_at_cents, images, categories(slug, name)")
        .eq("active", true)
        .order("created_at", { ascending: false });
      if (oferta) query = query.not("compare_at_cents", "is", null);
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []).filter((p: any) => !categoria || p.categories?.slug === categoria);
    },
  });

  const filtered = (products ?? []).filter((p) =>
    p.name.toLowerCase().includes(term.trim().toLowerCase()),
  );

  const title = oferta
    ? "Ofertas"
    : ((products?.[0] as any)?.categories?.name && categoria
      ? (products?.[0] as any).categories.name
      : "Todos los productos");

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="mx-auto max-w-7xl px-4 py-8">
        <h1 className="text-3xl">{title}</h1>
        <Input
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Buscar en el catálogo…"
          maxLength={60}
          className="mt-4 max-w-sm"
        />
        {isLoading ? (
          <p className="mt-8 text-muted-foreground">Cargando productos…</p>
        ) : filtered.length === 0 ? (
          <p className="mt-8 text-muted-foreground">No encontramos productos con ese criterio.</p>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
            {filtered.map((p) => (
              <ProductCard key={p.slug} product={p as any} />
            ))}
          </div>
        )}
      </div>
      <Footer />
    </div>
  );
}
