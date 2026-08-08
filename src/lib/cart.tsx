import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type CartItem = {
  productId: string;
  slug: string;
  name: string;
  image: string;
  priceCents: number;
  size: string;
  color: string;
  quantity: number;
};

type CartContextValue = {
  items: CartItem[];
  add: (item: CartItem) => void;
  remove: (key: string) => void;
  setQuantity: (key: string, quantity: number) => void;
  clear: () => void;
  count: number;
  subtotalCents: number;
};

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "vickmoda.cart.v1";

export const itemKey = (i: CartItem) => `${i.productId}|${i.size}|${i.color}`;

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) setItems(JSON.parse(raw) as CartItem[]);
    } catch {
      /* ignore */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items, hydrated]);

  const value = useMemo<CartContextValue>(() => {
    return {
      items,
      add: (item) =>
        setItems((prev) => {
          const key = itemKey(item);
          const existing = prev.find((p) => itemKey(p) === key);
          if (existing) {
            return prev.map((p) =>
              itemKey(p) === key ? { ...p, quantity: p.quantity + item.quantity } : p,
            );
          }
          return [...prev, item];
        }),
      remove: (key) => setItems((prev) => prev.filter((p) => itemKey(p) !== key)),
      setQuantity: (key, quantity) =>
        setItems((prev) =>
          prev.map((p) => (itemKey(p) === key ? { ...p, quantity: Math.max(1, quantity) } : p)),
        ),
      clear: () => setItems([]),
      count: items.reduce((acc, i) => acc + i.quantity, 0),
      subtotalCents: items.reduce((acc, i) => acc + i.quantity * i.priceCents, 0),
    };
  }, [items]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart debe usarse dentro de CartProvider");
  return ctx;
}
