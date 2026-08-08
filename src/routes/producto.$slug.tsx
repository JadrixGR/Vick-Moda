import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ShieldCheck, Truck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Footer, Header } from "@/components/store/Layout";
import { Button } from "@/components/ui/button";
import { discountPercent, soles } from "@/lib/format";
import { useCart } from "@/lib/cart";
import { resolveProductImage } from "@/lib/product-image";

export const Route = createFileRoute("/producto/$slug")({
  head: ({ params }) => ({
    meta: [
      { title: `${params.slug.replace(/-/g, " ")} | Vick Moda` },
      {
        name: "description",
        content: "Detalle del producto, tallas disponibles y delivery a domicilio.",
      },
      { property: "og:title", content: "Producto | Vick Moda" },
      { property: "og:description", content: "Compra online y recibe en la puerta de tu casa." },
    ],
  }),
  component: ProductoDetalle,
});

function ProductoDetalle() {
  const { slug } = Route.useParams();
  const navigate = useNavigate();
  const { add } = useCart();
  const [size, setSize] = useState<string>("");
  const [color, setColor] = useState<string>("");

  const { data: product, isLoading } = useQuery({
    queryKey: ["product", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("slug", slug)
        .eq("active", true)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <p className="mx-auto max-w-7xl px-4 py-16 text-muted-foreground">Cargando producto…</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="mx-auto max-w-7xl px-4 py-16">
          <h1 className="text-2xl">Producto no disponible</h1>
          <Link to="/catalogo" className="text-primary underline">
            Volver al catálogo
          </Link>
        </div>
        <Footer />
      </div>
    );
  }

  const off = discountPercent(product.price_cents, product.compare_at_cents);
  const sizes: string[] = product.sizes ?? [];
  const colors: string[] = product.colors ?? [];

  const addToCart = (goToCart: boolean) => {
    if (sizes.length > 0 && !size) {
      toast.error("Elige una talla");
      return;
    }
    add({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      image: resolveProductImage(product.images?.[0]),
      priceCents: product.price_cents,
      size: size || (sizes[0] ?? ""),
      color: color || (colors[0] ?? ""),
      quantity: 1,
    });
    if (goToCart) void navigate({ to: "/carrito" });
    else toast.success("Producto agregado al carrito");
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 md:grid-cols-2">
        <div className="relative overflow-hidden border border-border bg-card">
          <img
            src={resolveProductImage(product.images?.[0])}
            alt={product.name}
            className="aspect-[4/5] w-full object-cover"
          />
          {off ? (
            <span className="absolute left-0 top-4 bg-sale px-3 py-1 text-sm font-bold text-sale-foreground">
              -{off}%
            </span>
          ) : null}
        </div>

        <div>
          <span className="text-xs uppercase tracking-wide text-muted-foreground">
            {product.brand}
          </span>
          <h1 className="mt-1 text-3xl">{product.name}</h1>
          <div className="mt-4 flex items-baseline gap-3">
            <span className="text-3xl font-bold">{soles(product.price_cents)}</span>
            {product.compare_at_cents ? (
              <span className="text-lg text-muted-foreground line-through">
                {soles(product.compare_at_cents)}
              </span>
            ) : null}
          </div>
          <p className="mt-4 text-muted-foreground">{product.description}</p>

          {sizes.length > 0 ? (
            <div className="mt-6">
              <p className="text-sm font-semibold">Talla</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {sizes.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSize(s)}
                    className={`min-w-12 border px-3 py-2 text-sm ${
                      size === s
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {colors.length > 0 ? (
            <div className="mt-4">
              <p className="text-sm font-semibold">Color</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {colors.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`border px-3 py-2 text-sm ${
                      color === c
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <p className="mt-4 text-sm text-muted-foreground">
            {product.stock > 0 ? `${product.stock} unidades disponibles` : "Sin stock"}
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button size="lg" onClick={() => addToCart(true)} disabled={product.stock <= 0}>
              Comprar ahora
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() => addToCart(false)}
              disabled={product.stock <= 0}
            >
              Agregar al carrito
            </Button>
          </div>

          <div className="mt-6 space-y-2 border-t border-border pt-4 text-sm text-muted-foreground">
            <p className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-primary" /> Delivery a domicilio marcando tu ubicación
              en el mapa
            </p>
            <p className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" /> Pago seguro con tarjeta o Yape
            </p>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
}
