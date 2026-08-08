import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { type StripeEnv, verifyWebhook } from "@/lib/stripe.server";
import type { Database } from "@/integrations/supabase/types";

let _supabase: ReturnType<typeof createClient<Database>> | null = null;
function getSupabase() {
  if (!_supabase) {
    _supabase = createClient<Database>(
      process.env["SUPABASE_URL"]!,
      process.env["SUPABASE_SERVICE_ROLE_KEY"]!,
    );
  }
  return _supabase;
}


async function markOrder(session: any, paid: boolean) {
  const orderId = session?.metadata?.order_id;
  if (!orderId) return;
  await getSupabase()
    .from("orders")
    .update(
      paid
        ? { payment_status: "pagado", status: "confirmado", updated_at: new Date().toISOString() }
        : { payment_status: "fallido", updated_at: new Date().toISOString() },
    )
    .eq("id", orderId);
}

export const Route = createFileRoute("/api/public/payments/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const rawEnv = new URL(request.url).searchParams.get("env");
        if (rawEnv !== "sandbox" && rawEnv !== "live") {
          return Response.json({ received: true, ignored: "invalid env" });
        }
        const env: StripeEnv = rawEnv;
        try {
          const event = await verifyWebhook(request, env);
          switch (event.type) {
            case "checkout.session.completed": {
              const session = event.data.object;
              if (session.payment_status !== "unpaid") await markOrder(session, true);
              break;
            }
            case "checkout.session.async_payment_succeeded":
              await markOrder(event.data.object, true);
              break;
            case "checkout.session.async_payment_failed":
              await markOrder(event.data.object, false);
              break;
            default:
              break;
          }
          return Response.json({ received: true });
        } catch (e) {
          console.error("Webhook error:", e);
          return new Response("Webhook error", { status: 400 });
        }
      },
    },
  },
});
