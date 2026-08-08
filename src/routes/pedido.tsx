import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Footer, Header } from "@/components/store/Layout";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/cart";
import { soles } from "@/lib/format";
import { confirmOrder } from "@/lib/checkout.functions";

type Summary = {
  orderNumber: number;
  status: string;
  paymentStatus: string;
  totalCents: number;
  customerName: string;
  addressLine: string;
};

export const Route = createFileRoute("/pedido")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { payment_id?: string | undefined; external_reference?: string | undefined } => ({
    payment_id: typeof search["payment_id"] === "string" ? search["payment_id"] : undefined,
    external_reference:
      typeof search["external_reference"] === "string" ? search["external_reference"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Confirmación de pedido | Vick Moda" },
      { name: "description", content: "Estado de tu pedido y datos de la entrega." },
      { property: "og:title", content: "Confirmación de pedido | Vick Moda" },
      { property: "og:description", content: "Gracias por comprar en Vick Moda." },
    ],
  }),
  component: Pedido,
});

function Pedido() {
  const { payment_id: paymentId, external_reference: orderId } = Route.useSearch();
  const { clear } = useCart();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orderId) {
      setError("No encontramos información del pedido.");
      return;
    }
    void (async () => {
      const result = await confirmOrder({ data: { orderId, paymentId } });
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setSummary(result);
      if (result.paymentStatus === "pagado") clear();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId, paymentId]);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        {error ? (
          <>
            <h1 className="text-2xl">{error}</h1>
            <Button asChild className="mt-4">
              <Link to="/">Volver al inicio</Link>
            </Button>
          </>
        ) : !summary ? (
          <p className="flex items-center justify-center text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Confirmando tu pedido…
          </p>
        ) : (
          <>
            <CheckCircle2 className="mx-auto h-14 w-14 text-primary" />
            <h1 className="mt-4 text-3xl">
              {summary.paymentStatus === "pagado"
                ? "¡Pago confirmado!"
                : summary.paymentStatus === "fallido"
                  ? "El pago no fue aprobado"
                  : "Pago pendiente"}
            </h1>
            <p className="mt-2 text-muted-foreground">
              Pedido #{summary.orderNumber} · {summary.customerName}
            </p>
            <div className="mt-6 border border-border bg-card p-5 text-left text-sm">
              <p>
                <span className="text-muted-foreground">Total:</span>{" "}
                <span className="font-semibold">{soles(summary.totalCents)}</span>
              </p>
              <p className="mt-1">
                <span className="text-muted-foreground">Entrega en:</span> {summary.addressLine}
              </p>
              <p className="mt-1">
                <span className="text-muted-foreground">Estado:</span> {summary.status}
              </p>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              Nuestro deliverista usará la ubicación que marcaste en el mapa para llegar a tu casa.
            </p>
            <Button asChild className="mt-6">
              <Link to="/catalogo">Seguir comprando</Link>
            </Button>
          </>
        )}
      </div>
      <Footer />
    </div>
  );
}
