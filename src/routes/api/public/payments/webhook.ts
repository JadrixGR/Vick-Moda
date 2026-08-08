import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type Stripe from "stripe";
import { verifyWebhook } from "@/lib/stripe.server";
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

async function markOrder(session: Stripe.Checkout.Session, paid: boolean) {
  const orderId = session.metadata?.["order_id"];
  if (!orderId) return;

  const { error } = await getSupabase()
    .from("orders")
    .update(
      paid
        ? { payment_status: "pagado", status: "confirmado", updated_at: new Date().toISOString() }
        : { payment_status: "fallido", updated_at: new Date().toISOString() },
    )
    .eq("id", orderId);

  if (error) throw new Error(`No se pudo actualizar el pedido ${orderId}: ${error.message}`);
}

export const Route = createFileRoute("/api/public/payments/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const event = await verifyWebhook(request);

          switch (event.type) {
            case "checkout.session.completed": {
              const session = event.data.object as Stripe.Checkout.Session;
              if (session.payment_status !== "unpaid") await markOrder(session, true);
              break;
            }
            case "checkout.session.async_payment_succeeded":
              await markOrder(event.data.object as Stripe.Checkout.Session, true);
              break;
            case "checkout.session.async_payment_failed":
            case "checkout.session.expired":
              await markOrder(event.data.object as Stripe.Checkout.Session, false);
              break;
            default:
              break;
          }

          return Response.json({ received: true });
        } catch (error) {
          console.error("Webhook error:", error);
          return new Response("Webhook signature verification failed", { status: 400 });
        }
      },
    },
  },
});
