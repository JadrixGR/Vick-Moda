import Stripe from "stripe";

function getEnv(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`${key} no está configurado`);
  return value;
}

let stripeClient: Stripe | null = null;

export function createStripeClient(): Stripe {
  if (stripeClient) return stripeClient;

  const secretKey = getEnv("STRIPE_SECRET_KEY");
  if (!/^sk_(test|live)_/.test(secretKey)) {
    throw new Error("STRIPE_SECRET_KEY no contiene una clave secreta válida de Stripe");
  }

  stripeClient = new Stripe(secretKey);
  return stripeClient;
}

export function getStripeErrorMessage(error: unknown): string {
  if (error && typeof error === "object") {
    const stripeError = error as { message?: string; raw?: { message?: string } };
    const message = stripeError.raw?.message ?? stripeError.message;
    if (message) return message;
  }
  return "Stripe no pudo procesar la solicitud";
}

export async function verifyWebhook(request: Request): Promise<Stripe.Event> {
  const signature = request.headers.get("stripe-signature");
  if (!signature) throw new Error("Falta la firma de Stripe");

  const rawBody = await request.text();
  if (!rawBody) throw new Error("El webhook no contiene datos");

  return createStripeClient().webhooks.constructEventAsync(
    rawBody,
    signature,
    getEnv("STRIPE_WEBHOOK_SECRET"),
  );
}
