// Portal de Stripe: cambiar tarjeta, ver facturas, cambiar a anual o cancelar.
import { admin, cors, json, safeOrigin, stripe, userFromRequest } from "./stripe.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);

  const user = await userFromRequest(req);
  if (!user) return json({ error: "Vuelve a iniciar sesión e intenta de nuevo." }, 401);
  const body = await req.json().catch(() => ({}));
  const origin = safeOrigin(body?.origin);

  const { data: row } = await admin
    .from("subscriptions")
    .select("stripe_customer_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!row?.stripe_customer_id) return json({ error: "Todavía no tienes pagos con nosotros." }, 404);

  try {
    const session = await stripe.billingPortal.sessions.create({
      customer: row.stripe_customer_id,
      return_url: `${origin}/ajustes?seccion=plan`,
      locale: "es",
    });
    return json({ url: session.url });
  } catch (err) {
    console.error("billing-portal", err);
    return json({ error: "No pudimos abrir tus pagos. Intenta de nuevo." }, 500);
  }
});
