import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Loader2,
  MessageCircle,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import { Footer, Header } from "@/components/store/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCart } from "@/lib/cart";
import { soles } from "@/lib/format";
import { confirmOrder, submitYapePayment } from "@/lib/checkout.functions";
import type { YapeConfig } from "@/lib/yape.server";

type Summary = {
  orderNumber: number;
  status: string;
  paymentStatus: string;
  paymentOperation: string | null;
  totalCents: number;
  customerName: string;
  addressLine: string;
  yape: YapeConfig;
};

export const Route = createFileRoute("/pedido")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { external_reference?: string | undefined } => ({
    external_reference:
      typeof search["external_reference"] === "string" ? search["external_reference"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Pago de pedido | Vick Moda" },
      { name: "description", content: "Paga tu pedido por Yape y consulta su validación." },
      { property: "og:title", content: "Pago de pedido | Vick Moda" },
      { property: "og:description", content: "Completa tu pago por Yape en Vick Moda." },
    ],
  }),
  component: Pedido,
});

function Pedido() {
  const { external_reference: orderId } = Route.useSearch();
  const { clear } = useCart();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [operationCode, setOperationCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [qrFailed, setQrFailed] = useState(false);

  useEffect(() => {
    if (!orderId) {
      setError("No encontramos información del pedido.");
      return;
    }
    void (async () => {
      const result = await confirmOrder({ data: { orderId } });
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setSummary(result);
      setOperationCode(result.paymentOperation ?? "");
      if (["pagado", "en_revision"].includes(result.paymentStatus)) clear();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  const whatsappUrl = useMemo(() => {
    if (!summary?.yape.whatsappPhone) return null;
    const message = [
      "Hola Vick Moda, ya realicé el pago por Yape.",
      `Pedido: #${summary.orderNumber}`,
      `Monto: ${soles(summary.totalCents)}`,
      `Operación: ${summary.paymentOperation ?? operationCode.trim()}`,
      "Adjunto la captura de la operación para su validación.",
    ].join("\n");
    return `https://wa.me/${summary.yape.whatsappPhone}?text=${encodeURIComponent(message)}`;
  }, [operationCode, summary]);

  const notifyPayment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!orderId) return;
    setSubmitting(true);
    try {
      const result = await submitYapePayment({
        data: { orderId, operationCode: operationCode.trim() },
      });
      if ("error" in result) throw new Error(result.error);
      const normalizedCode = operationCode.replace(/\s+/g, "").toUpperCase();
      setSummary((current) =>
        current
          ? { ...current, paymentStatus: "en_revision", paymentOperation: normalizedCode }
          : current,
      );
      clear();
      toast.success("Recibimos tu aviso de pago");
    } catch (paymentError) {
      toast.error(
        paymentError instanceof Error ? paymentError.message : "No se pudo registrar el aviso",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const paymentStatus = summary?.paymentStatus;
  const awaitingReview = paymentStatus === "en_revision";
  const rejected = paymentStatus === "rechazado";
  const paid = paymentStatus === "pagado";

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-2xl px-4 py-10">
        {error ? (
          <div className="text-center">
            <h1 className="text-2xl">{error}</h1>
            <Button asChild className="mt-4">
              <Link to="/">Volver al inicio</Link>
            </Button>
          </div>
        ) : !summary ? (
          <p className="flex items-center justify-center py-16 text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Cargando tu pedido…
          </p>
        ) : (
          <>
            <div className="text-center">
              {paid ? (
                <CheckCircle2 className="mx-auto h-14 w-14 text-primary" />
              ) : awaitingReview ? (
                <Clock3 className="mx-auto h-14 w-14 text-amber-600" />
              ) : rejected ? (
                <AlertCircle className="mx-auto h-14 w-14 text-destructive" />
              ) : (
                <Smartphone className="mx-auto h-14 w-14 text-primary" />
              )}
              <h1 className="mt-4 text-3xl">
                {paid
                  ? "¡Pago confirmado!"
                  : awaitingReview
                    ? "Pago enviado para revisión"
                    : rejected
                      ? "No pudimos validar el pago"
                      : "Completa tu pago por Yape"}
              </h1>
              <p className="mt-2 text-muted-foreground">
                Pedido #{summary.orderNumber} · {summary.customerName}
              </p>
            </div>

            <div className="mt-6 border border-border bg-card p-5 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Total exacto a pagar</span>
                <strong className="text-lg">{soles(summary.totalCents)}</strong>
              </div>
              <p className="mt-2">
                <span className="text-muted-foreground">Entrega en:</span> {summary.addressLine}
              </p>
              <p className="mt-1">
                <span className="text-muted-foreground">Estado:</span> {summary.status}
              </p>
            </div>

            {!paid ? (
              <section className="mt-5 border border-border bg-card p-5">
                {!summary.yape.configured ? (
                  <p className="text-sm text-destructive">
                    El número de Yape todavía no está configurado. Contacta a Vick Moda antes de
                    pagar.
                  </p>
                ) : (
                  <>
                    <h2 className="text-xl">Paga desde tu aplicación Yape</h2>
                    <div className="mt-4 grid items-center gap-5 sm:grid-cols-[1fr_auto]">
                      <div className="space-y-2 text-sm">
                        <p>
                          <span className="text-muted-foreground">Número:</span>{" "}
                          <strong className="text-lg">{summary.yape.displayPhone}</strong>
                        </p>
                        <p>
                          <span className="text-muted-foreground">Titular:</span>{" "}
                          <strong>{summary.yape.owner}</strong>
                        </p>
                        <p className="text-muted-foreground">
                          Verifica el nombre del titular en Yape antes de confirmar la operación.
                        </p>
                      </div>
                      {summary.yape.qrUrl && !qrFailed ? (
                        <img
                          src={summary.yape.qrUrl}
                          alt="Código QR para pagar a Vick Moda por Yape"
                          className="mx-auto h-40 w-40 border border-border object-contain"
                          onError={() => setQrFailed(true)}
                        />
                      ) : null}
                    </div>

                    {rejected ? (
                      <p className="mt-4 border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                        Revisa el número de operación o comunícate por WhatsApp. Puedes registrar
                        una nueva operación debajo.
                      </p>
                    ) : null}

                    {!awaitingReview ? (
                      <form onSubmit={notifyPayment} className="mt-5 space-y-3 border-t pt-5">
                        <div>
                          <Label htmlFor="operation-code">Número de operación de Yape</Label>
                          <Input
                            id="operation-code"
                            required
                            minLength={4}
                            maxLength={40}
                            value={operationCode}
                            onChange={(event) => setOperationCode(event.target.value)}
                            placeholder="Ejemplo: 12345678"
                          />
                          <p className="mt-1 text-xs text-muted-foreground">
                            Lo encontrarás en el detalle o constancia de tu operación.
                          </p>
                        </div>
                        <Button type="submit" className="w-full" disabled={submitting}>
                          {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                          Ya hice el Yape
                        </Button>
                      </form>
                    ) : (
                      <div className="mt-5 border-t pt-5">
                        <p className="text-sm">
                          Registramos la operación <strong>{summary.paymentOperation}</strong>. La
                          administradora confirmará el abono desde su aplicación Yape.
                        </p>
                        {whatsappUrl ? (
                          <Button asChild className="mt-4 w-full">
                            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                              <MessageCircle className="mr-2 h-4 w-4" /> Enviar captura por WhatsApp
                            </a>
                          </Button>
                        ) : null}
                        <p className="mt-2 text-center text-xs text-muted-foreground">
                          En WhatsApp solo tendrás que adjuntar la captura; el pedido y el monto ya
                          estarán escritos.
                        </p>
                      </div>
                    )}
                  </>
                )}
              </section>
            ) : (
              <p className="mt-5 border border-primary/30 bg-primary/10 p-4 text-sm">
                Tu pago y tu pedido están confirmados. Ahora prepararemos las prendas para la
                entrega.
              </p>
            )}

            <p className="mt-5 text-center text-sm text-muted-foreground">
              El stock y la ganancia se actualizan únicamente cuando la administradora confirma el
              pago recibido.
            </p>
            <div className="mt-6 text-center">
              <Button asChild variant="outline">
                <Link to="/catalogo">Volver al catálogo</Link>
              </Button>
            </div>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
