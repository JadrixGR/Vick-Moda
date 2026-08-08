import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Footer, Header } from "@/components/store/Layout";
import { useAuth } from "@/hooks/useAuth";
import { soles } from "@/lib/format";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/mis-pedidos")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Mis pedidos | Vick Moda" },
      {
        name: "description",
        content: "Consulta el estado y el detalle de tus pedidos realizados en Vick Moda.",
      },
      { property: "og:title", content: "Mis pedidos | Vick Moda" },
      { property: "og:description", content: "Historial y estado de tus compras en Vick Moda." },
    ],
  }),
  component: MyOrders,
});

const STATUS: Record<string, string> = {
  pendiente: "Pendiente de pago",
  pagado: "Pagado",
  preparando: "Preparando",
  en_camino: "En camino",
  entregado: "Entregado",
  cancelado: "Cancelado",
};

function MyOrders() {
  const { user, loading } = useAuth();

  const { data: orders } = useQuery({
    queryKey: ["mis-pedidos", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("id, order_number, status, total_cents, created_at, address_line, order_items(*)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-2xl">Mis pedidos</h1>
        {loading ? null : !user ? (
          <div className="mt-6 border border-border bg-card p-6 text-sm">
            <p className="text-muted-foreground">Inicia sesión para ver tus pedidos.</p>
            <Button asChild className="mt-4">
              <Link to="/auth" search={{ modo: "ingresar", redirect: "/mis-pedidos" }}>
                Iniciar sesión
              </Link>
            </Button>
          </div>
        ) : orders && orders.length > 0 ? (
          <ul className="mt-6 space-y-4">
            {orders.map((o) => (
              <li key={o.id} className="border border-border bg-card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">Pedido #{o.order_number}</span>
                  <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium">
                    {STATUS[o.status] ?? o.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {new Date(o.created_at).toLocaleString("es-PE")} · {o.address_line}
                </p>
                <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
                  {(o.order_items ?? []).map((it) => (
                    <li key={it.id}>
                      {it.quantity} × {it.name}
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-right font-semibold">{soles(o.total_cents)}</p>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-6 border border-border bg-card p-6 text-sm text-muted-foreground">
            Aún no tienes pedidos.{" "}
            <Link to="/catalogo" className="text-primary underline">
              Ver catálogo
            </Link>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
