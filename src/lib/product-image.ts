const LEGACY_PRODUCT_IMAGES: Record<string, string> = {
  "p-vestido.jpg": "/products/vestido-midi-floral.webp",
  "p-casaca.jpg": "/products/casaca-denim-clasica.webp",
  "p-chompa.jpg": "/products/chompa-tejida-beige.webp",
  "p-polo.jpg": "/products/polo-blanco-algodon.webp",
};

export function resolveProductImage(image: string | null | undefined): string {
  if (!image) return "/favicon.png";

  const pathname = image.split("?", 1)[0]?.toLowerCase() ?? "";
  const filename = pathname.split("/").pop() ?? "";

  return LEGACY_PRODUCT_IMAGES[filename] ?? image;
}
