import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { CheckIcon, SpinnerGapIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import { toast } from "sonner";
import { Page } from "@/components/ui/page";
import { PageHeader } from "@/components/ui/page-header";
import { buttonClass } from "@/components/ui/button-styles";
import { FREE_LIMITS, PRICES, type Interval } from "@/lib/plans";
import { useFounderSpots, usePlan } from "@/lib/use-plan";
import { openBillingPortal, startCheckout } from "@/lib/billing";

export const Route = createFileRoute("/planes")({
  head: () => ({ meta: [{ title: "Planes — Grofit" }] }),
  component: Planes,
});

const money = (n: number) => `$${n.toLocaleString("es-MX")}`;
const longDate = (d: Date | string) =>
  new Date(d).toLocaleDateString("es-MX", { day: "numeric", month: "long" });

function Planes() {
  const plan = usePlan();
  const spots = useFounderSpots();
  const [interval, setBilling] = useState<Interval>("month");
  const [busy, setBusy] = useState(false);
  const founder = spots !== 0; // null (sin dato) también muestra fundador
  // Antes del lanzamiento no se vende Pro, salvo en desarrollo para probar el cobro.
  const canBuy = plan.access !== "prelaunch" || import.meta.env.DEV;
  const isPaid = plan.access === "paid";

  // Al volver de Stripe: ?pago=ok | cancelado
  useEffect(() => {
    try {
      const p = new URLSearchParams(window.location.search).get("pago");
      if (p === "ok") toast.success("¡Listo! Ya tienes Pro. Puede tardar unos segundos en verse.");
      if (p === "cancelado") toast("No se hizo ningún cobro.");
    } catch {
      // sin URL
    }
  }, []);

  const buy = async () => {
    setBusy(true);
    const error = await startCheckout(interval);
    if (error) {
      toast.error(error);
      setBusy(false);
    }
  };
  const manage = async () => {
    setBusy(true);
    const error = await openBillingPortal();
    if (error) toast.error(error);
    setBusy(false);
  };

  const proPrice = founder ? PRICES.founder[interval] : PRICES.pro[interval];
  const regular = PRICES.pro[interval];

  const notice =
    plan.access === "trial" ? (
      <>
        <strong>
          Te {plan.trialDaysLeft === 1 ? "queda 1 día" : `quedan ${plan.trialDaysLeft} días`} de
          Pro.
        </strong>{" "}
        Después pasas a Gratis, sin perder tus ventas.
      </>
    ) : plan.access === "prelaunch" ? (
      <>
        <strong>Los planes salen el 12 de enero.</strong> Ese día te damos 14 días de Pro para
        probarlo, sin tarjeta. Hasta entonces, todo sigue igual.
      </>
    ) : isPaid && plan.subscription?.current_period_end ? (
      <>
        <strong>Tienes Pro.</strong>{" "}
        {plan.subscription.cancel_at_period_end || plan.subscription.status === "canceled"
          ? `Sigue activo hasta el ${longDate(plan.subscription.current_period_end)}.`
          : `Se renueva el ${longDate(plan.subscription.current_period_end)}.`}
      </>
    ) : null;

  return (
    <Page className="space-y-6">
      <PageHeader
        title="Vende gratis. Crece con Pro."
        subtitle="Registrar ventas siempre es gratis. Pro te dice cuánto ganas y a quién venderle."
        actions={
          !isPaid && (
            <div
              role="radiogroup"
              aria-label="Forma de pago"
              className="inline-flex rounded-md bg-surface-2 p-1"
            >
              {(
                [
                  ["month", "Mensual"],
                  ["year", "Anual"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={interval === key}
                  onClick={() => setBilling(key)}
                  className={clsx(
                    "h-10 rounded px-4 text-[14px] font-bold transition",
                    interval === key
                      ? "bg-surface shadow-[0_1px_2px_rgba(17,17,17,0.08)]"
                      : "text-text-secondary",
                  )}
                >
                  {label}
                  {key === "year" && <span className="ml-1 text-success">· 2 meses gratis</span>}
                </button>
              ))}
            </div>
          )
        }
      />

      {notice && (
        <p className="rounded-lg bg-surface-2 px-4 py-3.5 text-[15px] leading-snug">{notice}</p>
      )}

      <div className="grid items-start gap-5 pt-2 lg:grid-cols-3 lg:items-stretch">
        <PlanCard
          title="Gratis"
          description="Para dejar la libreta y el Excel."
          price="$0"
          features={[
            "Ventas y tickets sin límite",
            `Hasta ${FREE_LIMITS.products} productos`,
            `Hasta ${FREE_LIMITS.stores} tiendas`,
            `Tus últimos ${FREE_LIMITS.historyDays} días en Inicio y Ventas`,
            `Calculadora de costo real en ${FREE_LIMITS.calculatorProducts} productos`,
          ]}
          action={
            <p className="flex h-12 items-center justify-center rounded-md border border-border text-[15px] font-semibold text-text-secondary">
              {plan.access === "free" ? "Tu plan actual" : "Siempre disponible"}
            </p>
          }
        />
        <PlanCard
          featured
          tag={founder && !isPaid ? "Precio fundador" : undefined}
          title="Pro"
          description="Para saber cuánto te deja cada producto y cada tienda."
          price={isPaid ? undefined : money(proPrice)}
          period={
            isPaid
              ? undefined
              : interval === "month"
                ? founder
                  ? "al mes durante tu primer año"
                  : "al mes"
                : founder
                  ? "tu primer año"
                  : "al año"
          }
          priceNote={
            isPaid
              ? undefined
              : founder
                ? `Después, ${money(regular)}${interval === "month" ? " al mes" : " al año"}. Solo para los primeros 50 negocios${spots ? ` · quedan ${spots}` : ""}.`
                : interval === "year"
                  ? `Equivale a ${money(Math.round(regular / 12))} al mes.`
                  : undefined
          }
          includesLabel="Todo lo de Gratis, y además:"
          features={[
            "Calculadora de costo real en todos tus productos",
            "Todo tu historial, desde tu primera venta",
            "Productos y tiendas sin límite",
            "Qué tienda te regresa más producto",
            "Exportar a Excel",
            "Ayuda por WhatsApp",
          ]}
          action={
            isPaid ? (
              <button
                type="button"
                onClick={manage}
                disabled={busy}
                className={buttonClass({ variant: "secondary", size: "lg", block: true })}
              >
                {busy ? "Abriendo…" : "Administrar pago y factura"}
              </button>
            ) : canBuy ? (
              <>
                <button
                  type="button"
                  onClick={buy}
                  disabled={busy}
                  className={buttonClass({ variant: "cta", size: "lg", block: true })}
                >
                  {busy && <SpinnerGapIcon className="h-4 w-4 animate-spin" aria-hidden />}
                  {busy
                    ? "Abriendo pago…"
                    : plan.access === "trial"
                      ? "Quedarme con Pro"
                      : "Pasar a Pro"}
                </button>
                <p className="-mt-2 text-[13px] text-text-muted">
                  Sin plazo forzoso. Cancelas cuando quieras.
                </p>
              </>
            ) : (
              <p className="flex h-12 items-center justify-center rounded-md bg-surface-2 text-[15px] font-semibold text-text-secondary">
                Sale el 12 de enero
              </p>
            )
          }
        />
        <PlanCard
          muted
          title="Negocio"
          soon
          description="Para cuando ya vendes con equipo o en varios lugares."
          price={money(PRICES.business.month)}
          period="al mes"
          includesLabel="Todo lo de Pro, y además:"
          features={[
            "Hasta 5 personas, cada una con su acceso",
            "Varios eventos a la vez, cada uno con su corte",
            "Reportes por punto de venta y por vendedor",
          ]}
          action={
            <a
              href={`mailto:hola@guillermoml.com?subject=${encodeURIComponent("Avísame cuando salga el plan Negocio")}`}
              className={buttonClass({ variant: "secondary", size: "lg", block: true })}
            >
              Avísame cuando salga
            </a>
          }
        />
      </div>

      <div className="grid gap-6 border-t-2 border-text-primary pt-5 md:grid-cols-3">
        <Faq q="¿Qué pasa si no pago?">
          Sigues vendiendo en Gratis. Tus ventas de antes se quedan guardadas y vuelven a aparecer
          cuando pases a Pro.
        </Faq>
        <Faq q="¿Puedo cancelar?">
          Sí, cuando quieras y sin llamar a nadie. Pro sigue activo hasta que termine lo que ya
          pagaste.
        </Faq>
        <Faq q="¿Cómo pago?">
          Con tarjeta de débito o crédito. Precios en pesos, con IVA incluido.
        </Faq>
      </div>
      <div className="h-16 md:h-4" />
    </Page>
  );
}

function PlanCard({
  title,
  description,
  price,
  period,
  priceNote,
  tag,
  soon,
  featured,
  muted,
  includesLabel,
  features,
  action,
}: {
  title: string;
  description: string;
  price?: string;
  period?: string;
  priceNote?: string;
  tag?: string;
  soon?: boolean;
  featured?: boolean;
  muted?: boolean;
  includesLabel?: string;
  features: string[];
  action: ReactNode;
}) {
  return (
    <section
      className={clsx(
        "relative flex flex-col gap-5 rounded-lg p-6",
        featured ? "border-2 border-cta bg-surface" : "border border-border",
        muted ? "bg-surface-2" : "bg-surface",
      )}
    >
      {tag && (
        <span className="absolute -top-3 left-5 rounded-sm bg-cta px-2.5 py-0.5 text-[12px] font-extrabold uppercase tracking-[0.04em] text-cta-foreground">
          {tag}
        </span>
      )}
      <div>
        <h2 className="flex items-center gap-2 text-[20px] font-extrabold">
          {title}
          {soon && (
            <span className="rounded-sm border border-border bg-surface px-2 py-0.5 text-[12px] font-bold text-text-secondary">
              Próximamente
            </span>
          )}
        </h2>
        <p className="mt-1 text-[14px] text-text-secondary">{description}</p>
      </div>
      {price && (
        <div>
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-display text-[40px] font-black tracking-[-0.02em]">{price}</span>
            {period && <span className="text-[15px] text-text-secondary">{period}</span>}
          </p>
          {priceNote && <p className="mt-1 text-[13px] text-text-muted">{priceNote}</p>}
        </div>
      )}
      {action}
      <div>
        {includesLabel && <p className="mb-3 text-[13px] font-bold">{includesLabel}</p>}
        <ul className="flex flex-col gap-2.5">
          {features.map((f) => (
            <li key={f} className="flex gap-2.5 text-[14px] leading-snug text-text-secondary">
              <CheckIcon
                className={clsx(
                  "mt-0.5 h-4 w-4 shrink-0",
                  featured ? "text-cta" : "text-text-primary",
                )}
                weight="bold"
                aria-hidden
              />
              {f}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Faq({ q, children }: { q: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="mb-1.5 text-[15px] font-extrabold">{q}</h3>
      <p className="text-[14px] leading-relaxed text-text-secondary">{children}</p>
    </div>
  );
}
