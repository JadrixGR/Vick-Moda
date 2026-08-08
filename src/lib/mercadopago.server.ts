import { createHmac, timingSafeEqual } from "node:crypto";

const API = "https://api.mercadopago.com";

function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`${key} no está configurado`);
  return value;
}

async function mercadoPagoFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${requireEnv("MERCADOPAGO_ACCESS_TOKEN")}`,
      "Content-Type": "application/json",
      ...init?.headers,
    },
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await response.json().catch(() => ({}))) as T & {
    message?: string;
    error?: string;
  };
  if (!response.ok) {
    throw new Error(body.message ?? body.error ?? `Mercado Pago respondió ${response.status}`);
  }
  return body;
}

export type MercadoPagoPayment = {
  id: number;
  status: "approved" | "pending" | "in_process" | "rejected" | "cancelled" | string;
  status_detail?: string;
  external_reference?: string;
  transaction_amount?: number;
  payment_method_id?: string;
};

export async function createPaymentPreference(input: {
  orderId: string;
  orderNumber: number;
  customerEmail: string;
  origin: string;
  items: Array<{ title: string; quantity: number; unitPriceCents: number }>;
}): Promise<{ id: string; checkoutUrl: string }> {
  const result = await mercadoPagoFetch<{
    id: string;
    init_point?: string;
    sandbox_init_point?: string;
  }>("/checkout/preferences", {
    method: "POST",
    body: JSON.stringify({
      items: input.items.map((item) => ({
        id: input.orderId,
        title: item.title,
        currency_id: "PEN",
        quantity: item.quantity,
        unit_price: item.unitPriceCents / 100,
      })),
      payer: { email: input.customerEmail },
      external_reference: input.orderId,
      metadata: { order_id: input.orderId, order_number: input.orderNumber },
      back_urls: {
        success: `${input.origin}/pedido`,
        pending: `${input.origin}/pedido`,
        failure: `${input.origin}/pedido`,
      },
      notification_url: `${input.origin}/api/public/payments/webhook`,
      auto_return: "approved",
      statement_descriptor: "VICK MODA",
    }),
  });
  const isTest = requireEnv("MERCADOPAGO_ACCESS_TOKEN").startsWith("TEST-");
  const checkoutUrl = isTest
    ? (result.sandbox_init_point ?? result.init_point)
    : (result.init_point ?? result.sandbox_init_point);
  if (!result.id || !checkoutUrl) throw new Error("Mercado Pago no devolvió el enlace de pago");
  return { id: result.id, checkoutUrl };
}

export function getPayment(paymentId: string): Promise<MercadoPagoPayment> {
  if (!/^\d+$/.test(paymentId)) throw new Error("Identificador de pago inválido");
  return mercadoPagoFetch<MercadoPagoPayment>(`/v1/payments/${paymentId}`);
}

export function verifyMercadoPagoWebhook(request: Request, dataId: string): boolean {
  const signature = request.headers.get("x-signature") ?? "";
  const requestId = request.headers.get("x-request-id") ?? "";
  const secret = requireEnv("MERCADOPAGO_WEBHOOK_SECRET");
  const parts = Object.fromEntries(
    signature.split(",").map((part) => {
      const [key, value] = part.trim().split("=", 2);
      return [key, value];
    }),
  );
  const timestamp = parts["ts"];
  const received = parts["v1"];
  if (!timestamp || !received || !requestId || !dataId) return false;

  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${timestamp};`;
  const expected = createHmac("sha256", secret).update(manifest).digest("hex");
  const expectedBuffer = Buffer.from(expected, "hex");
  const receivedBuffer = Buffer.from(received, "hex");
  return (
    expectedBuffer.length === receivedBuffer.length &&
    timingSafeEqual(expectedBuffer, receivedBuffer)
  );
}

export function getPaymentErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "No se pudo iniciar el pago con Mercado Pago";
}
