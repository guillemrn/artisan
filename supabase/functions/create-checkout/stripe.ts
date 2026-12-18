import Stripe from "npm:stripe@17.7.0";
import { createClient } from "npm:@supabase/supabase-js@2";

export const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "", {
  httpClient: Stripe.createFetchHttpClient(),
});

/** Cliente con service role: solo para el servidor (escribe la tabla subscriptions). */
export const admin = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  { auth: { persistSession: false } },
);

export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

/** Solo regresamos a dominios de Grofit (evita redirecciones a sitios ajenos). */
export function safeOrigin(origin: unknown) {
  const o = typeof origin === "string" ? origin : "";
  if (/^https:\/\/(www\.)?getgrofit\.com$/.test(o)) return o;
  if (/^http:\/\/localhost:\d+$/.test(o)) return o;
  return "https://getgrofit.com";
}

/** Usuario que llama (por su token de Supabase). */
export async function userFromRequest(req: Request) {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user;
}
