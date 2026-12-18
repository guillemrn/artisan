// Abre Stripe Checkout para Pro (mensual o anual), con precio fundador si quedan lugares.
import { admin, cors, json, safeOrigin, stripe, userFromRequest } from "./stripe.ts";

const PRICE = {
  month: Deno.env.get("STRIPE_PRICE_PRO_MONTH") ?? "",
  year: Deno.env.get("STRIPE_PRICE_PRO_YEAR") ?? "",
};
const FOUNDER_COUPON = {
  month: Deno.env.get("STRIPE_COUPON_FOUNDER_MONTH") ?? "",
  year: Deno.env.get("STRIPE_COUPON_FOUNDER_YEAR") ?? "",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);

  const user = await userFromRequest(req);
  if (!user) return json({ error: "Vuelve a iniciar sesión e intenta de nuevo." }, 401);

  const body = await req.json().catch(() => ({}));
  const interval: "month" | "year" = body?.interval === "year" ? "year" : "month";
  const origin = safeOrigin(body?.origin);
  if (!PRICE[interval]) return json({ error: "Falta configurar el precio en Stripe." }, 500);

  try {
    // Un cliente de Stripe por cuenta de Grofit.
    const { data: row } = await admin
      .from("subscriptions")
      .select("stripe_customer_id, plan, status")
      .eq("user_id", user.id)
      .maybeSingle();
    if (row && row.plan !== "free" && (row.status === "active" || row.status === "trialing")) {
      return json({ error: "Ya tienes Pro. Puedes administrarlo desde Ajustes." }, 409);
    }

    let customerId = row?.stripe_customer_id as string | undefined;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email ?? undefined,
        name: (user.user_metadata?.business_name as string | undefined) ?? undefined,
        metadata: { user_id: user.id },
      });
      customerId = customer.id;
      await admin
        .from("subscriptions")
        .upsert({ user_id: user.id, stripe_customer_id: customerId, updated_at: new Date().toISOString() });
    }

    // Precio fundador: primeros 50. El cupón en Stripe también tiene tope de 50.
    const { data: spots } = await admin.rpc("founder_spots_left");
    const coupon = (spots ?? 0) > 0 ? FOUNDER_COUPON[interval] : "";

    const params = {
      mode: "subscription" as const,
      customer: customerId,
      client_reference_id: user.id,
      line_items: [{ price: PRICE[interval], quantity: 1 }],
      locale: "es" as const,
      success_url: `${origin}/planes?pago=ok`,
      cancel_url: `${origin}/planes?pago=cancelado`,
      subscription_data: { metadata: { user_id: user.id, founder: coupon ? "true" : "false" } },
      ...(coupon ? { discounts: [{ coupon }] } : {}),
    };

    let session;
    try {
      session = await stripe.checkout.sessions.create(params);
    } catch (err) {
      // Si el cupón ya se acabó, cobramos el precio normal.
      if (!coupon) throw err;
      const { discounts: _omit, ...rest } = params as typeof params & { discounts?: unknown };
      session = await stripe.checkout.sessions.create({
        ...rest,
        subscription_data: { metadata: { user_id: user.id, founder: "false" } },
      });
    }
    return json({ url: session.url });
  } catch (err) {
    console.error("create-checkout", err);
    return json({ error: "No pudimos abrir el pago. Intenta de nuevo." }, 500);
  }
});
