import { supabase } from "@/core/supabase/client";
import type { Interval } from "@/lib/plans";

/** Abre el cobro de Stripe (Checkout) para Pro. Regresa el error si no se pudo. */
export async function startCheckout(interval: Interval): Promise<string | null> {
  const { data, error } = await supabase.functions.invoke<{ url?: string; error?: string }>(
    "create-checkout",
    { body: { interval, origin: window.location.origin } },
  );
  if (error || !data?.url) return data?.error ?? "No pudimos abrir el pago. Intenta de nuevo.";
  window.location.assign(data.url);
  return null;
}

/** Abre el portal de Stripe para cambiar tarjeta, plan o cancelar. */
export async function openBillingPortal(): Promise<string | null> {
  const { data, error } = await supabase.functions.invoke<{ url?: string; error?: string }>(
    "billing-portal",
    { body: { origin: window.location.origin } },
  );
  if (error || !data?.url) return data?.error ?? "No pudimos abrir tus pagos. Intenta de nuevo.";
  window.location.assign(data.url);
  return null;
}
