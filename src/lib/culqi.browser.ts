type CulqiToken = { id: string; email?: string };
type CulqiError = { user_message?: string; merchant_message?: string };
type CulqiInstance = {
  token?: CulqiToken;
  error?: CulqiError;
  culqi?: () => void;
  open: () => void;
  close: () => void;
};
type CulqiConstructor = new (publicKey: string, config: Record<string, unknown>) => CulqiInstance;

declare global {
  interface Window {
    CulqiCheckout?: CulqiConstructor;
  }
}

let culqiLoader: Promise<CulqiConstructor> | null = null;

function loadCulqi(): Promise<CulqiConstructor> {
  if (window.CulqiCheckout) return Promise.resolve(window.CulqiCheckout);
  if (culqiLoader) return culqiLoader;
  culqiLoader = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>("script[data-vick-culqi]");
    const script = existing ?? document.createElement("script");
    script.onload = () =>
      window.CulqiCheckout
        ? resolve(window.CulqiCheckout)
        : reject(new Error("El formulario de pago no terminó de cargar."));
    script.onerror = () => reject(new Error("No se pudo descargar el formulario de pago."));
    if (!existing) {
      script.src = "https://js.culqi.com/checkout-js";
      script.async = true;
      script.dataset["vickCulqi"] = "true";
      document.head.appendChild(script);
    }
  });
  return culqiLoader;
}

export async function openCulqiCheckout(input: {
  amountCents: number;
  email: string;
  onToken: (tokenId: string) => void;
  onError: (message: string) => void;
}): Promise<void> {
  const publicKey = import.meta.env["VITE_CULQI_PUBLIC_KEY"];
  if (!publicKey || !/^pk_(test|live)_/.test(publicKey)) {
    throw new Error("Falta configurar VITE_CULQI_PUBLIC_KEY en Render.");
  }
  const Checkout = await loadCulqi();
  const paymentMethods = {
    tarjeta: true,
    yape: input.amountCents <= 200_000,
    billetera: false,
    bancaMovil: false,
    agente: false,
    cuotealo: false,
  };
  const culqi = new Checkout(publicKey, {
    settings: { title: "Vick Moda", currency: "PEN", amount: input.amountCents },
    client: { email: input.email },
    options: {
      lang: "es",
      installments: false,
      modal: true,
      paymentMethods,
      paymentMethodsSort: ["tarjeta", "yape"],
    },
    appearance: {
      theme: "default",
      hiddenCulqiLogo: false,
      hiddenBannerContent: false,
      hiddenBanner: false,
      hiddenToolBarAmount: false,
      hiddenEmail: false,
      menuType: "select",
      buttonCardPayText: "Pagar",
      logo: `${window.location.origin}/favicon.png`,
      defaultStyle: {
        bannerColor: "#9f1239",
        buttonBackground: "#9f1239",
        menuColor: "#9f1239",
        linksColor: "#9f1239",
        buttonTextColor: "#ffffff",
        priceColor: "#9f1239",
      },
    },
  });
  culqi.culqi = () => {
    if (culqi.token?.id) {
      const tokenId = culqi.token.id;
      culqi.close();
      input.onToken(tokenId);
      return;
    }
    input.onError(
      culqi.error?.user_message ?? culqi.error?.merchant_message ?? "No se pudo generar el pago.",
    );
  };
  culqi.open();
}
