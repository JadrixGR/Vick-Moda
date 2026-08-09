export type YapeConfig = {
  configured: boolean;
  phone: string;
  displayPhone: string;
  owner: string;
  whatsappPhone: string;
  qrUrl: string | null;
};

function digits(value: string | undefined): string {
  return (value ?? "").replace(/\D/g, "");
}

export function getYapeConfigServer(): YapeConfig {
  const phone = digits(process.env["YAPE_PHONE"]);
  const configured = /^9\d{8}$/.test(phone);
  const whatsappFromEnvironment = digits(process.env["WHATSAPP_PHONE"]);
  const qrUrl = process.env["YAPE_QR_URL"]?.trim() || null;

  return {
    configured,
    phone: configured ? phone : "",
    displayPhone: configured ? phone.replace(/(\d{3})(\d{3})(\d{3})/, "$1 $2 $3") : "",
    owner: process.env["YAPE_OWNER"]?.trim() || "Vick Moda",
    whatsappPhone: /^\d{11,15}$/.test(whatsappFromEnvironment)
      ? whatsappFromEnvironment
      : configured
        ? `51${phone}`
        : "",
    qrUrl,
  };
}

export function getServerErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Ocurrió un error inesperado. Inténtalo nuevamente.";
}
