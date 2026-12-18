// Webhook de Stripe: la única forma de cambiar el plan de una cuenta.
import Stripe from "npm:stripe@17.7.0";
import { admin, stripe } from "./stripe.ts";

const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "";
const crypto = Stripe.createSubtleCryptoProvider();
const STATUSES = new Set(["active", "trialing", "past_due", "canceled", "incomplete", "unpaid"]);

async function userIdFor(sub: Stripe.Subscription) {
  if (sub.metadata?.user_id) return sub.metadata.user_id;
  const customer = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const { data } = await admin
    .from("subscriptions")
    .select("user_id")
    .eq("stripe_customer_id", customer)
    .maybeSingle();
  return data?.user_id ?? null;
}

async function saveSubscription(sub: Stripe.Subscription) {
  const userId = await userIdFor(sub);
  if (!userId) {
    console.warn("stripe-webhook: suscripción sin cuenta", sub.id);
    return;
  }
  const item = sub.items.data[0];
  // Según la versión de la API, el fin del periodo viene en la suscripción o en el item.
  const periodEnd =
    (sub as unknown as { current_period_end?: number }).current_period_end ??
    (item as unknown as { current_period_end?: number }).current_period_end ??
    null;
  const status = STATUSES.has(sub.status) ? sub.status : "incomplete";
  const { error } = await admin.from("subscriptions").upsert({
    user_id: userId,
    plan: "pro",
    status,
    interval: item?.price?.recurring?.interval === "year" ? "year" : "month",
    current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
    cancel_at_period_end: sub.cancel_at_period_end,
    founder: sub.metadata?.founder === "true",
    stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
    stripe_subscription_id: sub.id,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}

Deno.serve(async (req) => {
  const signature = req.headers.get("Stripe-Signature");
  if (!signature) return new Response("Falta la firma", { status: 400 });
  const raw = await req.text();

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(raw, signature, secret, undefined, crypto);
  } catch (err) {
    console.error("stripe-webhook: firma inválida", err);
    return new Response("Firma inválida", { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.subscription) {
          const sub = await stripe.subscriptions.retrieve(String(session.subscription));
          await saveSubscription(sub);
        }
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        await saveSubscription(event.data.object as Stripe.Subscription);
        break;
      default:
        break;
    }
  } catch (err) {
    console.error("stripe-webhook", event.type, err);
    return new Response("Error", { status: 500 });
  }
  return new Response(JSON.stringify({ received: true }), {
    headers: { "Content-Type": "application/json" },
  });
});
