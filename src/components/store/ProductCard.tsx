import { Link } from "@tanstack/react-router";
import { discountPercent, soles } from "@/lib/format";
import { resolveProductImage } from "@/lib/product-image";

export type ProductCardData = {
  slug: string;
  name: string;
  brand: string;
  price_cents: number;
  compare_at_cents: number | null;
  images: string[];
  stock?: number;
};

export function ProductCard({ product }: { product: ProductCardData }) {
  const off = discountPercent(product.price_cents, product.compare_at_cents);

  return (
    <Link
      to="/producto/$slug"
      params={{ slug: product.slug }}
      className="group flex flex-col border border-border bg-card transition-shadow hover:shadow-lg"
    >
      <div className="relative aspect-[4/5] overflow-hidden bg-muted">
        <img
          src={resolveProductImage(product.images[0])}
          alt={product.name}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {off ? (
          <span className="absolute left-0 top-3 bg-sale px-2 py-1 text-xs font-bold text-sale-foreground">
            -{off}%
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <span className="text-xs uppercase tracking-wide text-muted-foreground">
          {product.brand}
        </span>
        <span className="line-clamp-2 text-sm text-foreground">{product.name}</span>
        {typeof product.stock === "number" ? (
          <span className={`text-xs ${product.stock > 0 ? "text-muted-foreground" : "text-sale"}`}>
            {product.stock > 0 ? `Stock: ${product.stock}` : "Agotado"}
          </span>
        ) : null}
        <div className="mt-auto flex items-baseline gap-2 pt-2">
          <span className="text-lg font-bold text-foreground">{soles(product.price_cents)}</span>
          {product.compare_at_cents ? (
            <span className="text-sm text-muted-foreground line-through">
              {soles(product.compare_at_cents)}
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
