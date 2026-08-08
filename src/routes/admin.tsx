import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ExternalLink, Loader2, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { soles } from "@/lib/format";
import { resolveProductImage } from "@/lib/product-image";

export const Route = createFileRoute("/admin")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Panel de administración | Vick Moda" },
      { name: "description", content: "Gestiona productos y pedidos de la tienda Vick Moda." },
      { property: "og:title", content: "Panel de administración | Vick Moda" },
      { property: "og:description", content: "Gestión interna de la tienda." },
    ],
  }),
  component: Admin,
});

function Admin() {
  const [session, setSession] = useState<any>(null);
  const [checking, setChecking] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase.auth.getSession();
      setSession(data.session);
      if (data.session) {
        const { data: roles } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", data.session.user.id);
        setIsAdmin((roles ?? []).some((r) => r.role === "admin"));
      }
      setChecking(false);
    };
    void load();
    const { data: sub } = supabase.auth.onAuthStateChange(() => void load());
    return () => sub.subscription.unsubscribe();
  }, []);

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (!session) return <SignIn />;

  if (!isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="text-2xl">Cuenta sin permisos de administrador</h1>
        <p className="text-sm text-muted-foreground">
          Tu cuenta ({session.user.email}) aún no tiene el rol de administrador.
        </p>
        <Button variant="outline" onClick={() => supabase.auth.signOut()}>
          Cerrar sesión
        </Button>
      </div>
    );
  }

  return <Dashboard email={session.user.email} />;
}

function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent, mode: "in" | "up") => {
    e.preventDefault();
    setLoading(true);
    const fn =
      mode === "in"
        ? supabase.auth.signInWithPassword({ email, password })
        : supabase.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: `${window.location.origin}/admin` },
          });
    const { error } = await fn;
    setLoading(false);
    if (error) toast.error(error.message);
    else if (mode === "up") toast.success("Cuenta creada. Pide que te asignen el rol admin.");
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-secondary px-4">
      <form
        onSubmit={(e) => submit(e, "in")}
        className="w-full max-w-sm space-y-4 border border-border bg-card p-6"
      >
        <h1 className="text-2xl">
          <span className="text-primary">Vick</span>Moda · Admin
        </h1>
        <div>
          <Label htmlFor="email">Correo</Label>
          <Input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="password">Contraseña</Label>
          <Input
            id="password"
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <Button type="submit" className="w-full" disabled={loading}>
          Ingresar
        </Button>
        <Button
          type="button"
          variant="outline"
          className="w-full"
          disabled={loading}
          onClick={(e) => submit(e, "up")}
        >
          Crear cuenta
        </Button>
      </form>
    </div>
  );
}

function Dashboard({ email }: { email: string }) {
  return (
    <div className="min-h-screen bg-background">
      <header className="flex items-center justify-between border-b border-border bg-card px-4 py-3">
        <span className="font-display text-xl font-bold">
          <span className="text-primary">Vick</span>Moda · Admin
        </span>
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          {email}
          <Button size="sm" variant="outline" onClick={() => supabase.auth.signOut()}>
            <LogOut className="mr-1 h-4 w-4" /> Salir
          </Button>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 py-6">
        <Tabs defaultValue="pedidos">
          <TabsList>
            <TabsTrigger value="pedidos">Pedidos</TabsTrigger>
            <TabsTrigger value="productos">Productos</TabsTrigger>
            <TabsTrigger value="delivery">Delivery</TabsTrigger>
          </TabsList>
          <TabsContent value="pedidos">
            <Orders />
          </TabsContent>
          <TabsContent value="productos">
            <Products />
          </TabsContent>
          <TabsContent value="delivery">
            <DeliverySettings />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function Orders() {
  const queryClient = useQueryClient();
  const { data: orders, isLoading } = useQuery({
    queryKey: ["admin-orders"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("*, order_items(*)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const setStatus = async (id: string, status: string) => {
    const { error } = await supabase.from("orders").update({ status }).eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Pedido actualizado");
      void queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
    }
  };

  if (isLoading) return <p className="py-6 text-muted-foreground">Cargando pedidos…</p>;
  if (!orders?.length) return <p className="py-6 text-muted-foreground">Aún no hay pedidos.</p>;

  return (
    <ul className="space-y-3 py-4">
      {orders.map((o: any) => (
        <li key={o.id} className="border border-border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-semibold">
                Pedido #{o.order_number} · {soles(o.total_cents)}
              </p>
              <p className="text-sm text-muted-foreground">
                {o.customer_name} · {o.phone} · {o.email}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`px-2 py-1 text-xs font-semibold ${
                  o.payment_status === "pagado"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                Pago: {o.payment_status}
              </span>
              <select
                value={o.status}
                onChange={(e) => setStatus(o.id, e.target.value)}
                className="border border-border bg-background px-2 py-1 text-sm"
              >
                {["pendiente", "confirmado", "en camino", "entregado", "cancelado"].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p className="mt-2 text-sm">
            {o.address_line} {o.district ? `· ${o.district}` : ""}
          </p>
          {o.address_reference ? (
            <p className="text-sm text-muted-foreground">Ref: {o.address_reference}</p>
          ) : null}
          <ul className="mt-2 text-sm text-muted-foreground">
            {o.order_items?.map((it: any) => (
              <li key={it.id}>
                {it.quantity}× {it.name} {it.size ? `(Talla ${it.size})` : ""}
              </li>
            ))}
          </ul>
          <a
            href={`https://www.openstreetmap.org/?mlat=${o.lat}&mlon=${o.lng}#map=18/${o.lat}/${o.lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary underline"
          >
            <ExternalLink className="h-4 w-4" /> Abrir ubicación en OpenStreetMap
          </a>
        </li>
      ))}
    </ul>
  );
}

function Products() {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    categorySlug: "mujer",
    price: "",
    compareAt: "",
    stock: "10",
    sizes: "S,M,L",
    colors: "",
    imageUrl: "",
  });

  const { data: products } = useQuery({
    queryKey: ["admin-products"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("id, name, price_cents, stock, active, images")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("categories")
        .select("id, name, slug")
        .order("sort_order");
      if (error) throw error;
      return data;
    },
  });

  const uploadImage = async (file: File) => {
    const path = `${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9.]/g, "")}`;
    const { error } = await supabase.storage.from("product-images").upload(path, file);
    if (error) {
      toast.error(error.message);
      return;
    }
    const { data } = await supabase.storage
      .from("product-images")
      .createSignedUrl(path, 60 * 60 * 24 * 365 * 5);
    if (data?.signedUrl) {
      setForm((f) => ({ ...f, imageUrl: data.signedUrl }));
      toast.success("Imagen subida");
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const category = categories?.find((c) => c.slug === form.categorySlug);
    const slug =
      form.name
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") + `-${Date.now().toString().slice(-4)}`;

    const { error } = await supabase.from("products").insert({
      name: form.name,
      slug,
      description: form.description,
      category_id: category?.id ?? null,
      price_cents: Math.round(Number(form.price) * 100),
      compare_at_cents: form.compareAt ? Math.round(Number(form.compareAt) * 100) : null,
      stock: Number(form.stock),
      sizes: form.sizes ? form.sizes.split(",").map((s) => s.trim()) : [],
      colors: form.colors ? form.colors.split(",").map((s) => s.trim()) : [],
      images: form.imageUrl ? [form.imageUrl] : [],
    });
    setSaving(false);
    if (error) toast.error(error.message);
    else {
      toast.success("Producto creado");
      setForm({ ...form, name: "", description: "", price: "", compareAt: "", imageUrl: "" });
      void queryClient.invalidateQueries({ queryKey: ["admin-products"] });
    }
  };

  const toggleActive = async (id: string, active: boolean) => {
    await supabase.from("products").update({ active: !active }).eq("id", id);
    void queryClient.invalidateQueries({ queryKey: ["admin-products"] });
  };

  return (
    <div className="grid gap-6 py-4 lg:grid-cols-2">
      <form onSubmit={save} className="space-y-3 border border-border bg-card p-4">
        <h2 className="text-xl">Nuevo producto</h2>
        <div>
          <Label htmlFor="p-name">Nombre</Label>
          <Input
            id="p-name"
            required
            maxLength={100}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </div>
        <div>
          <Label htmlFor="p-desc">Descripción</Label>
          <Textarea
            id="p-desc"
            maxLength={500}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="p-price">Precio (S/)</Label>
            <Input
              id="p-price"
              type="number"
              step="0.01"
              required
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="p-compare">Precio antes (S/)</Label>
            <Input
              id="p-compare"
              type="number"
              step="0.01"
              value={form.compareAt}
              onChange={(e) => setForm({ ...form, compareAt: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="p-stock">Stock</Label>
            <Input
              id="p-stock"
              type="number"
              value={form.stock}
              onChange={(e) => setForm({ ...form, stock: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="p-cat">Categoría</Label>
            <select
              id="p-cat"
              value={form.categorySlug}
              onChange={(e) => setForm({ ...form, categorySlug: e.target.value })}
              className="h-9 w-full border border-border bg-background px-2 text-sm"
            >
              {categories?.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="p-sizes">Tallas (separadas por coma)</Label>
            <Input
              id="p-sizes"
              value={form.sizes}
              onChange={(e) => setForm({ ...form, sizes: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="p-colors">Colores</Label>
            <Input
              id="p-colors"
              value={form.colors}
              onChange={(e) => setForm({ ...form, colors: e.target.value })}
            />
          </div>
        </div>
        <div>
          <Label htmlFor="p-img">Foto del producto</Label>
          <Input
            id="p-img"
            type="file"
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void uploadImage(file);
            }}
          />
          {form.imageUrl ? (
            <img src={form.imageUrl} alt="Vista previa" className="mt-2 h-24 w-20 object-cover" />
          ) : null}
        </div>
        <Button type="submit" className="w-full" disabled={saving}>
          Guardar producto
        </Button>
      </form>

      <div className="border border-border bg-card p-4">
        <h2 className="text-xl">Catálogo ({products?.length ?? 0})</h2>
        <ul className="mt-3 divide-y divide-border">
          {products?.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-2">
              <img
                src={resolveProductImage(p.images?.[0])}
                alt={p.name}
                className="h-14 w-12 object-cover"
              />
              <div className="flex-1 text-sm">
                <p className="font-medium">{p.name}</p>
                <p className="text-muted-foreground">
                  {soles(p.price_cents)} · stock {p.stock}
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={() => toggleActive(p.id, p.active)}>
                {p.active ? "Ocultar" : "Mostrar"}
              </Button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function DeliverySettings() {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<Record<string, any> | null>(null);

  const { data } = useQuery({
    queryKey: ["admin-settings"],
    queryFn: async () => {
      const [s, z] = await Promise.all([
        supabase.from("store_settings").select("*").maybeSingle(),
        supabase.from("delivery_zones").select("*").order("price_cents"),
      ]);
      return { settings: s.data, zones: z.data ?? [] };
    },
  });

  useEffect(() => {
    if (data?.settings && !settings) setSettings(data.settings as Record<string, any>);
  }, [data, settings]);

  const s = settings;

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!s) return;
    setSaving(true);
    const { error } = await supabase
      .from("store_settings")
      .update({
        shipping_mode: s["shipping_mode"],
        shipping_cents: Math.round(Number(s["shipping_cents"])),
        free_shipping_threshold_cents: Math.round(Number(s["free_shipping_threshold_cents"])),
        delivery_area: s["delivery_area"],
        store_lat: Number(s["store_lat"]),
        store_lng: Number(s["store_lng"]),
        per_km_cents: Math.round(Number(s["per_km_cents"])),
        min_shipping_cents: Math.round(Number(s["min_shipping_cents"])),
        max_km: Number(s["max_km"]),
      })
      .eq("id", true);
    setSaving(false);
    if (error) toast.error(error.message);
    else {
      toast.success("Configuración guardada");
      void queryClient.invalidateQueries({ queryKey: ["admin-settings"] });
    }
  };

  const saveZone = async (zone: Record<string, any>) => {
    const { error } = await supabase
      .from("delivery_zones")
      .update({
        name: zone["name"],
        price_cents: Math.round(Number(zone["price_cents"])),
        center_lat: Number(zone["center_lat"]),
        center_lng: Number(zone["center_lng"]),
        radius_km: Number(zone["radius_km"]),
        active: zone["active"],
      })
      .eq("id", zone["id"]);
    if (error) toast.error(error.message);
    else {
      toast.success("Zona actualizada");
      void queryClient.invalidateQueries({ queryKey: ["admin-settings"] });
    }
  };

  const addZone = async () => {
    const { error } = await supabase.from("delivery_zones").insert({
      name: "Nueva zona",
      price_cents: 700,
      center_lat: Number(s?.["store_lat"] ?? -6.4869),
      center_lng: Number(s?.["store_lng"] ?? -76.3653),
      radius_km: 3,
      active: true,
    });
    if (error) toast.error(error.message);
    else void queryClient.invalidateQueries({ queryKey: ["admin-settings"] });
  };

  const removeZone = async (id: string) => {
    const { error } = await supabase.from("delivery_zones").delete().eq("id", id);
    if (error) toast.error(error.message);
    else void queryClient.invalidateQueries({ queryKey: ["admin-settings"] });
  };

  if (!s) return <p className="py-6 text-muted-foreground">Cargando configuración…</p>;

  return (
    <div className="grid gap-6 py-4 lg:grid-cols-2">
      <form onSubmit={saveSettings} className="space-y-3 border border-border bg-card p-4">
        <h2 className="text-xl">Costo del delivery</h2>
        <div>
          <Label htmlFor="mode">Cómo se cobra el delivery</Label>
          <select
            id="mode"
            value={s["shipping_mode"] ?? "zona"}
            onChange={(e) => setSettings({ ...s, shipping_mode: e.target.value })}
            className="h-9 w-full border border-border bg-background px-2 text-sm"
          >
            <option value="fijo">Precio fijo para toda la ciudad</option>
            <option value="zona">Por zona (Tarapoto, Morales, La Banda…)</option>
            <option value="km">Por kilómetro desde la tienda</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="fijo">Precio fijo (céntimos)</Label>
            <Input
              id="fijo"
              type="number"
              value={s["shipping_cents"] ?? 0}
              onChange={(e) => setSettings({ ...s, shipping_cents: e.target.value })}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              {soles(Number(s["shipping_cents"] || 0))}
            </p>
          </div>
          <div>
            <Label htmlFor="gratis">Envío gratis desde (céntimos)</Label>
            <Input
              id="gratis"
              type="number"
              value={s["free_shipping_threshold_cents"] ?? 0}
              onChange={(e) =>
                setSettings({ ...s, free_shipping_threshold_cents: e.target.value })
              }
            />
            <p className="mt-1 text-xs text-muted-foreground">
              {soles(Number(s["free_shipping_threshold_cents"] || 0))}
            </p>
          </div>
          <div>
            <Label htmlFor="perkm">Precio por km (céntimos)</Label>
            <Input
              id="perkm"
              type="number"
              value={s["per_km_cents"] ?? 0}
              onChange={(e) => setSettings({ ...s, per_km_cents: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="minkm">Mínimo a cobrar (céntimos)</Label>
            <Input
              id="minkm"
              type="number"
              value={s["min_shipping_cents"] ?? 0}
              onChange={(e) => setSettings({ ...s, min_shipping_cents: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="maxkm">Radio máximo de reparto (km)</Label>
            <Input
              id="maxkm"
              type="number"
              step="0.1"
              value={s["max_km"] ?? 0}
              onChange={(e) => setSettings({ ...s, max_km: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="area">Área de reparto</Label>
            <Input
              id="area"
              value={s["delivery_area"] ?? ""}
              onChange={(e) => setSettings({ ...s, delivery_area: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="lat">Latitud de la tienda</Label>
            <Input
              id="lat"
              type="number"
              step="0.000001"
              value={s["store_lat"] ?? 0}
              onChange={(e) => setSettings({ ...s, store_lat: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="lng">Longitud de la tienda</Label>
            <Input
              id="lng"
              type="number"
              step="0.000001"
              value={s["store_lng"] ?? 0}
              onChange={(e) => setSettings({ ...s, store_lng: e.target.value })}
            />
          </div>
        </div>
        <Button type="submit" className="w-full" disabled={saving}>
          Guardar configuración
        </Button>
      </form>

      <div className="space-y-3 border border-border bg-card p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl">Zonas de reparto</h2>
          <Button size="sm" variant="outline" onClick={addZone}>
            Agregar zona
          </Button>
        </div>
        <ul className="space-y-4">
          {(data?.zones ?? []).map((zone: any) => (
            <ZoneRow key={zone.id} zone={zone} onSave={saveZone} onDelete={removeZone} />
          ))}
        </ul>
      </div>
    </div>
  );
}

function ZoneRow({
  zone,
  onSave,
  onDelete,
}: {
  zone: any;
  onSave: (z: Record<string, any>) => void;
  onDelete: (id: string) => void;
}) {
  const [draft, setDraft] = useState<Record<string, any>>(zone);

  return (
    <li className="space-y-2 border border-border p-3">
      <Input
        value={draft["name"]}
        onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        placeholder="Nombre de la zona"
      />
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label className="text-xs">Precio (céntimos)</Label>
          <Input
            type="number"
            value={draft["price_cents"]}
            onChange={(e) => setDraft({ ...draft, price_cents: e.target.value })}
          />
        </div>
        <div>
          <Label className="text-xs">Radio (km)</Label>
          <Input
            type="number"
            step="0.1"
            value={draft["radius_km"]}
            onChange={(e) => setDraft({ ...draft, radius_km: e.target.value })}
          />
        </div>
        <div>
          <Label className="text-xs">Latitud centro</Label>
          <Input
            type="number"
            step="0.000001"
            value={draft["center_lat"]}
            onChange={(e) => setDraft({ ...draft, center_lat: e.target.value })}
          />
        </div>
        <div>
          <Label className="text-xs">Longitud centro</Label>
          <Input
            type="number"
            step="0.000001"
            value={draft["center_lng"]}
            onChange={(e) => setDraft({ ...draft, center_lng: e.target.value })}
          />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={!!draft["active"]}
          onChange={(e) => setDraft({ ...draft, active: e.target.checked })}
        />
        Zona activa
      </label>
      <div className="flex gap-2">
        <Button size="sm" onClick={() => onSave(draft)}>
          Guardar
        </Button>
        <Button size="sm" variant="outline" onClick={() => onDelete(zone.id)}>
          Eliminar
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Cobro: {soles(Number(draft["price_cents"] || 0))}
      </p>
    </li>
  );
}
