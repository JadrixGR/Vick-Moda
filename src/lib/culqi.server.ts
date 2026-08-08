const CULQI_API = "https://api.culqi.com/v2";

function requireSecretKey(): string {
  const key = process.env["CULQI_SECRET_KEY"];
  if (!key) throw new Error("Falta configurar CULQI_SECRET_KEY en Render.");
  if (!/^sk_(test|live)_/.test(key)) throw new Error("CULQI_SECRET_KEY no es una llave válida.");
  return key;
}

export type CulqiCharge = {
  id: string;
  object: string;
  amount: number;
  currency_code?: string;
  outcome?: { type?: string; merchant_message?: string; user_message?: string };
  source?: { type?: string };
};

export async function createCulqiCharge(input: {
  amountCents: number;
  email: string;
  sourceId: string;
  orderId: string;
  orderNumber: number;
}): Promise<CulqiCharge> {
  if (!/^(tkn|ype)_(test|live)_/.test(input.sourceId)) {
    throw new Error("El token de tarjeta o Yape no es válido.");
  }

  const response = await fetch(`${CULQI_API}/charges`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${requireSecretKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: input.amountCents,
      currency_code: "PEN",
      email: input.email,
      source_id: input.sourceId,
      description: `Pedido #${input.orderNumber} - Vick Moda`,
      metadata: { order_id: input.orderId, order_number: String(input.orderNumber) },
    }),
    signal: AbortSignal.timeout(20_000),
  });

  const body = (await response.json().catch(() => ({}))) as CulqiCharge & {
    user_message?: string;
    merchant_message?: string;
  };
  if (!response.ok || body.object !== "charge" || !body.id) {
    throw new Error(body.user_message ?? body.merchant_message ?? "Culqi no pudo aprobar el pago.");
  }
  return body;
}

export function getCulqiErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "No se pudo procesar el pago.";
}
