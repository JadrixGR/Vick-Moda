import { loadStripe, type Stripe } from "@stripe/stripe-js";

const publishableKey = import.meta.env["VITE_STRIPE_PUBLISHABLE_KEY"];

function requirePublishableKey(): string {
  if (!publishableKey || !/^pk_(test|live)_/.test(publishableKey)) {
    throw new Error("Configura VITE_STRIPE_PUBLISHABLE_KEY con la clave pública de Stripe.");
  }
  return publishableKey;
}

let stripePromise: Promise<Stripe | null> | null = null;

export function getStripe(): Promise<Stripe | null> {
  if (!stripePromise) stripePromise = loadStripe(requirePublishableKey());
  return stripePromise;
}
