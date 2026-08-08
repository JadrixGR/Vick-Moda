import { createFileRoute, Link } from "@tanstack/react-router";
import { Minus, Plus, Trash2 } from "lucide-react";
import { Footer, Header } from "@/components/store/Layout";
import { Button } from "@/components/ui/button";
import { itemKey, useCart } from "@/lib/cart";
import { soles } from "@/lib/format";
import { resolveProductImage } from "@/lib/product-image";

export const Route = createFileRoute("/carrito")({
  head: () => ({
    meta: [
      { title: "Tu carrito | Vick Moda" },
      { name: "description", content: "Revisa los productos de tu carrito antes de pagar." },
      { property: "og:title", content: "Tu carrito | Vick Moda" },
      { property: "og:description", content: "Revisa tu pedido y continúa al pago." },
    ],
  }),
  component: Carrito,
});

function Carrito() {
  const { items, remove, setQuantity, subtotalCents } = useCart();
  const shipping = subtotalCents >= 15000 || subtotalCents === 0 ? 0 : 1000;

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <h1 className="text-3xl">Tu carrito</h1>
          {items.length === 0 ? (
            <div className="mt-6 border border-border bg-card p-8 text-center">
              <p className="text-muted-foreground">Tu carrito está vacío.</p>
              <Button asChild className="mt-4">
                <Link to="/catalogo">Ir al catálogo</Link>
              </Button>
            </div>
          ) : (
            <ul className="mt-6 space-y-3">
              {items.map((item) => (
                <li
                  key={itemKey(item)}
                  className="flex gap-4 border border-border bg-card p-3"
                >
                  <img
                    src={resolveProductImage(item.image)}
                    alt={item.name}
                    loading="lazy"
                    className="h-28 w-24 shrink-0 object-cover"
                  />
                  <div className="flex flex-1 flex-col">
                    <span className="font-medium">{item.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {item.size ? `Talla ${item.size}` : ""} {item.color}
                    </span>
                    <div className="mt-auto flex items-center gap-3">
                      <div className="flex items-center border border-border">
                        <button
                          type="button"
                          className="px-2 py-1"
                          onClick={() => setQuantity(itemKey(item), item.quantity - 1)}
                          aria-label="Quitar una unidad"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="w-8 text-center text-sm">{item.quantity}</span>
                        <button
                          type="button"
                          className="px-2 py-1"
                          onClick={() => setQuantity(itemKey(item), item.quantity + 1)}
                          aria-label="Agregar una unidad"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => remove(itemKey(item))}
                        className="text-sm text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="mr-1 inline h-4 w-4" />
                        Quitar
                      </button>
                    </div>
                  </div>
                  <span className="font-semibold">{soles(item.priceCents * item.quantity)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <aside className="h-fit border border-border bg-card p-5">
          <h2 className="text-xl">Resumen</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Subtotal</dt>
              <dd>{soles(subtotalCents)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Delivery</dt>
              <dd>{shipping === 0 ? "Gratis" : soles(shipping)}</dd>
            </div>
            <div className="flex justify-between border-t border-border pt-2 text-base font-bold">
              <dt>Total</dt>
              <dd>{soles(subtotalCents + shipping)}</dd>
            </div>
          </dl>
          <Button asChild className="mt-5 w-full" size="lg" disabled={items.length === 0}>
            <Link to="/checkout">Continuar con la compra</Link>
          </Button>
          <p className="mt-2 text-center text-xs text-muted-foreground">
            En el siguiente paso marcarás tu ubicación en el mapa.
          </p>
        </aside>
      </div>
      <Footer />
    </div>
  );
}
