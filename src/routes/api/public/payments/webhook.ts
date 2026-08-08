import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { getPayment, verifyMercadoPagoWebhook } from "@/lib/mercadopago.server";
import type { Database } from "@/integrations/supabase/types";

let supabaseClient: ReturnType<typeof createClient<Database>> | null = null;

function getSupabase() {
  if (!supabaseClient) {
    supabaseClient = createClient<Database>(
      process.env["SUPABASE_URL"]!,
      process.env["SUPABASE_SERVICE_ROLE_KEY"]!,
    );
  }
  return supabaseClient;
}

export const Route = createFileRoute("/api/public/payments/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const url = new URL(request.url);
          const body = (await request.json().catch(() => ({}))) as {
            type?: string;
            data?: { id?: string | number };
          };
          const dataId = String(url.searchParams.get("data.id") ?? body.data?.id ?? "");
          const type = url.searchParams.get("type") ?? body.type;
          if (type !== "payment") return Response.json({ received: true });
          if (!verifyMercadoPagoWebhook(request, dataId)) {
            return new Response("Firma de Mercado Pago inválida", { status: 401 });
          }

          const payment = await getPayment(dataId);
          const orderId = payment.external_reference;
          if (!orderId) throw new Error("El pago no incluye el pedido");

          if (payment.status === "approved") {
            const { error } = await getSupabase().rpc("confirm_paid_order", {
              _order_id: orderId,
              _payment_id: String(payment.id),
            });
            if (error) throw new Error(error.message);
          } else if (["rejected", "cancelled"].includes(payment.status)) {
            const { error } = await getSupabase()
              .from("orders")
              .update({ payment_status: "fallido", provider_payment_id: String(payment.id) })
              .eq("id", orderId);
            if (error) throw new Error(error.message);
          }

          return Response.json({ received: true });
        } catch (error) {
          console.error("Mercado Pago webhook error:", error);
          return new Response("No se pudo procesar la notificación", { status: 400 });
        }
      },
    },
  },
});
