/**
 * Planes de Grofit: una sola regla para saber qué puede usar cada cuenta.
 *
 * - Antes del lanzamiento (12 de enero de 2027) todo está abierto, como hoy.
 * - Prueba de Pro: 14 días, sin tarjeta. Empieza al lanzar (cuentas que ya existen)
 *   o al crear la cuenta (si fue después del lanzamiento).
 * - Pro de pago: lo marca el webhook de Stripe en la tabla subscriptions.
 * - Si deja de pagar, pasa a Gratis sin perder nada: sigue vendiendo, y lo que pasa
 *   de los límites (o de 30 días de historial) solo se esconde.
 */

/** 12 de enero de 2027, 00:00 en Ciudad de México (UTC−6). */
export const PLANS_LAUNCH_AT = "2027-01-12T06:00:00.000Z";
export const TRIAL_DAYS = 14;
export const FOUNDER_SPOTS = 50;

export type PlanId = "free" | "pro" | "business";
export type Interval = "month" | "year";

export const PRICES = {
  pro: { month: 149, year: 1490 },
  founder: { month: 99, year: 990 },
  business: { month: 299, year: 2990 },
} as const;

export const FREE_LIMITS = {
  products: 25,
  stores: 3,
  historyDays: 30,
  calculatorProducts: 2,
} as const;

/** Fila de la tabla subscriptions (la escribe solo el webhook de Stripe). */
export type Subscription = {
  plan: PlanId;
  status: "active" | "trialing" | "past_due" | "canceled" | "incomplete" | "unpaid";
  interval: Interval | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  founder: boolean;
};

export type Access = "prelaunch" | "trial" | "paid" | "free";

export type Entitlements = {
  access: Access;
  /** Plan efectivo: lo que puede usar hoy. */
  plan: PlanId;
  isPro: boolean;
  /** Fin de la prueba (o cuándo empezará, antes del lanzamiento). */
  trialEndsAt: Date;
  trialDaysLeft: number;
  /** Límites que aplican hoy; null = sin límite. */
  limits: {
    products: number | null;
    stores: number | null;
    historyDays: number | null;
    calculatorProducts: number | null;
  };
  canExport: boolean;
  subscription: Subscription | null;
};

const DAY = 86_400_000;
/** Pagos atrasados: Stripe reintenta; le damos unos días antes de bajar a Gratis. */
const PAST_DUE_GRACE_DAYS = 7;

export function trialWindow(userCreatedAt: string | null | undefined) {
  const launch = new Date(PLANS_LAUNCH_AT).getTime();
  const created = userCreatedAt ? new Date(userCreatedAt).getTime() : launch;
  const start = Math.max(launch, Number.isFinite(created) ? created : launch);
  return { start: new Date(start), end: new Date(start + TRIAL_DAYS * DAY) };
}

function paidIsActive(sub: Subscription | null, now: Date) {
  if (!sub || sub.plan === "free") return false;
  if (sub.status === "active" || sub.status === "trialing") return true;
  if (sub.status === "past_due" && sub.current_period_end) {
    return now.getTime() < new Date(sub.current_period_end).getTime() + PAST_DUE_GRACE_DAYS * DAY;
  }
  // Cancelada: sigue con Pro hasta que termine lo que ya pagó.
  if (sub.status === "canceled" && sub.current_period_end) {
    return now.getTime() < new Date(sub.current_period_end).getTime();
  }
  return false;
}

const UNLIMITED = { products: null, stores: null, historyDays: null, calculatorProducts: null };

export function getEntitlements({
  now = new Date(),
  userCreatedAt,
  subscription,
}: {
  now?: Date;
  userCreatedAt?: string | null;
  subscription?: Subscription | null;
}): Entitlements {
  const sub = subscription ?? null;
  const trial = trialWindow(userCreatedAt);
  const daysLeft = Math.max(0, Math.ceil((trial.end.getTime() - now.getTime()) / DAY));
  const base = { trialEndsAt: trial.end, trialDaysLeft: daysLeft, subscription: sub };

  if (paidIsActive(sub, now)) {
    return {
      ...base,
      access: "paid",
      plan: sub!.plan,
      isPro: true,
      limits: UNLIMITED,
      canExport: true,
    };
  }
  if (now.getTime() < new Date(PLANS_LAUNCH_AT).getTime()) {
    return {
      ...base,
      access: "prelaunch",
      plan: "free",
      isPro: true,
      limits: UNLIMITED,
      canExport: true,
    };
  }
  if (now.getTime() < trial.end.getTime()) {
    return {
      ...base,
      access: "trial",
      plan: "pro",
      isPro: true,
      limits: UNLIMITED,
      canExport: true,
    };
  }
  return {
    ...base,
    access: "free",
    plan: "free",
    isPro: false,
    limits: { ...FREE_LIMITS },
    canExport: false,
  };
}

/** ¿Puede agregar uno más? (productos o tiendas). Lo que ya tiene nunca se borra. */
export function canAddMore(limit: number | null, current: number) {
  return limit === null || current < limit;
}

/** Fecha más vieja que se muestra (null = todo). */
export function historyCutoff(e: Pick<Entitlements, "limits">, now = new Date()) {
  return e.limits.historyDays === null
    ? null
    : new Date(now.getTime() - e.limits.historyDays * DAY);
}
