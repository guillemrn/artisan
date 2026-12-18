import { createFileRoute, Link } from "@tanstack/react-router";
import { HourlyRateForm } from "@/components/products/HourlyRate";
import { useHourlyRate } from "@/lib/use-hourly-rate";
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { CaretLeftIcon, CaretRightIcon, SpinnerGapIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import { toast } from "sonner";

import { Page } from "@/components/ui/page";
import { PAGE_TITLE } from "@/components/ui/page-header";
import { Modal } from "@/components/ui/modal";
import { buttonClass } from "@/components/ui/button-styles";
import { TicketCard } from "@/components/sales/TicketCard";
import { usePlanGate } from "@/components/plans/PlanGate";
import { useAuth } from "@/core/auth/auth-context";
import { supabase } from "@/core/supabase/client";
import { useArtisan } from "@/lib/artisan-store";
import { fetchArtisanData } from "@/lib/artisan-persistence";
import { formatMXN, isWalkInClient, USER_NAME, type Sale } from "@/lib/artisan-data";
import { exportClientsCSV, exportProductsCSV, exportSalesCSV } from "@/lib/csv";
import { parseGoal } from "@/lib/month-goal";
import { useAlertPrefs } from "@/lib/use-alert-prefs";
import { FREE_LIMITS } from "@/lib/plans";
import { usePlan } from "@/lib/use-plan";
import { openBillingPortal } from "@/lib/billing";
import { DEFAULT_TICKET_MESSAGE, useTicketBranding } from "@/lib/use-ticket-branding";

export const Route = createFileRoute("/ajustes")({
  head: () => ({ meta: [{ title: "Ajustes — Grofit" }] }),
  component: Ajustes,
});

const SUPPORT_EMAIL = "hola@guillermoml.com";

type SectionId = "negocio" | "plan" | "vendes" | "avisos" | "datos" | "cuenta" | "ayuda";
const SECTION_IDS: SectionId[] = [
  "negocio",
  "plan",
  "vendes",
  "avisos",
  "datos",
  "cuenta",
  "ayuda",
];

const INPUT =
  "h-12 w-full rounded-md border border-border bg-surface px-3 text-[16px] outline-none transition focus:border-text-primary disabled:opacity-60";

function initialSection(): SectionId | null {
  try {
    const s = new URLSearchParams(window.location.search).get("seccion");
    return SECTION_IDS.includes(s as SectionId) ? (s as SectionId) : null;
  } catch {
    return null;
  }
}

function Ajustes() {
  const { user, isDemo } = useAuth();
  const { products, clients, inventoryEnabled } = useArtisan();
  const branding = useTicketBranding();
  const alerts = useAlertPrefs();
  const plan = usePlan();
  // En celular empieza en la lista; en escritorio siempre hay una sección abierta.
  const [open, setOpen] = useState<SectionId | null>(initialSection);
  const active = open ?? "negocio";

  const meta = (user?.user_metadata ?? {}) as Record<string, string | undefined>;
  const fullName = meta.full_name || user?.email || USER_NAME;
  const email = user?.email ?? (isDemo ? "demo@getgrofit.com" : "");
  const goal = parseGoal(meta.monthly_goal);
  const hourly = useHourlyRate();
  const stores = clients.filter((c) => c.channel === "PDV" && !isWalkInClient(c.id)).length;

  const sections: { id: SectionId; title: string; summary: ReactNode; warn?: boolean }[] = [
    {
      id: "negocio",
      title: "Tu negocio y tu ticket",
      summary: [
        branding.businessName,
        branding.businessLine,
        branding.phone ? null : "falta tu WhatsApp",
      ]
        .filter(Boolean)
        .join(" · "),
      warn: !branding.phone,
    },
    {
      id: "plan",
      title: "Tu plan",
      summary:
        plan.access === "paid"
          ? `Pro${plan.subscription?.founder ? " · precio fundador" : ""}`
          : plan.access === "trial"
            ? `Pro de prueba · ${plan.trialDaysLeft === 1 ? "queda 1 día" : `quedan ${plan.trialDaysLeft} días`}`
            : plan.access === "prelaunch"
              ? "Gratis · Pro sale el 12 de enero"
              : "Gratis",
      warn: plan.access === "trial" && plan.trialDaysLeft <= 3,
    },
    {
      id: "vendes",
      title: "Inventario, meta y costos",
      summary: [
        inventoryEnabled ? "Con inventario" : "Sin inventario",
        goal ? `Meta ${formatMXN(goal)}` : "Sin meta del mes",
        hourly.rate ? `Tu hora ${formatMXN(hourly.rate)}` : null,
      ]
        .filter(Boolean)
        .join(" · "),
    },
    {
      id: "avisos",
      title: "Avisos sobre tus clientes",
      summary:
        alerts.prefs.off.debt && alerts.prefs.off.late
          ? "Apagados"
          : alerts.prefs.off.debt || alerts.prefs.off.late
            ? `Solo ${alerts.prefs.off.debt ? "quién no ha vuelto" : "quién te debe"}`
            : "Quién te debe y quién no ha vuelto: encendidos",
    },
    { id: "datos", title: "Tus datos", summary: "Descargar en Excel · Historial" },
    { id: "cuenta", title: "Tu cuenta", summary: [fullName, email].filter(Boolean).join(" · ") },
    { id: "ayuda", title: "Ayuda", summary: "Escríbenos o reporta un problema" },
  ];

  const current = sections.find((s) => s.id === active)!;

  return (
    <Page className="pt-0 md:pt-0">
      <div className="lg:grid lg:min-h-[calc(100dvh-4rem)] lg:grid-cols-[380px_minmax(0,1fr)] xl:grid-cols-[440px_minmax(0,1fr)]">
        {/* Lista de secciones */}
        <aside
          className={clsx(
            "flex flex-col pt-7 md:pt-8 lg:border-r lg:border-border lg:pr-8",
            open && "hidden lg:flex",
          )}
        >
          <h1 className={PAGE_TITLE}>Ajustes</h1>
          <nav aria-label="Secciones de ajustes" className="mt-5 border-t-2 border-text-primary">
            {sections.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setOpen(s.id)}
                aria-current={active === s.id ? "page" : undefined}
                className={clsx(
                  "-mx-3 grid w-[calc(100%+1.5rem)] grid-cols-[minmax(0,1fr)_16px] items-center gap-3 border-b border-border-soft px-3 py-3.5 text-left transition hover:bg-surface-2",
                  active === s.id && "lg:bg-surface-2",
                )}
              >
                <span className="min-w-0">
                  <span className="block text-[16px] font-bold">{s.title}</span>
                  <span
                    className={clsx(
                      "block truncate text-[14px]",
                      s.warn ? "font-semibold text-warning" : "text-text-muted",
                    )}
                  >
                    {s.summary}
                  </span>
                </span>
                <CaretRightIcon className="h-4 w-4 text-text-muted" aria-hidden />
              </button>
            ))}
          </nav>
          <p className="mt-6 text-[13px] text-text-muted lg:mt-auto lg:pb-8">Grofit Beta</p>
        </aside>

        {/* Panel de la sección */}
        <section
          aria-label={current.title}
          className={clsx("pt-7 md:pt-8 lg:pl-10", !open && "hidden lg:block")}
        >
          <button
            type="button"
            onClick={() => setOpen(null)}
            className="-mt-1 mb-3 inline-flex h-9 items-center gap-1 text-[14px] font-bold text-accent-text lg:hidden"
          >
            <CaretLeftIcon className="h-4 w-4" weight="bold" /> Ajustes
          </button>
          {active === "negocio" && <BusinessSection />}
          {active === "plan" && <PlanSection products={products.length} stores={stores} />}
          {active === "vendes" && <SellingSection goal={goal} />}
          {active === "avisos" && <AlertsSection />}
          {active === "datos" && <DataSection />}
          {active === "cuenta" && <AccountSection fullName={fullName} email={email} />}
          {active === "ayuda" && <HelpSection />}
        </section>
      </div>
    </Page>
  );
}

/* ---------- Piezas comunes ---------- */

function PanelHeader({ title, subtitle }: { title: string; subtitle?: ReactNode }) {
  return (
    <div className="border-b-2 border-text-primary pb-5">
      <h2 className="font-display text-[24px] font-black leading-tight tracking-[-0.02em] md:text-[28px]">
        {title}
      </h2>
      {subtitle && (
        <p className="mt-1.5 max-w-[60ch] text-[15px] text-text-secondary">{subtitle}</p>
      )}
    </div>
  );
}

function Row({
  title,
  description,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-border-soft py-4">
      <div className="min-w-[220px] flex-1">
        <p className="text-[16px] font-bold">{title}</p>
        {description && <p className="mt-0.5 text-[14px] text-text-secondary">{description}</p>}
      </div>
      {children}
    </div>
  );
}

function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={clsx(
        "relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 disabled:opacity-50",
        checked ? "bg-text-primary" : "bg-border",
      )}
    >
      <span
        className={clsx(
          "absolute top-1 h-5 w-5 rounded-full bg-surface transition-[left] duration-200",
          checked ? "left-6" : "left-1",
        )}
      />
    </button>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[14px] font-bold">{label}</span>
      {children}
      {hint && <span className="text-[13px] text-text-muted">{hint}</span>}
    </label>
  );
}

/* ---------- Secciones ---------- */

function BusinessSection() {
  const { updateProfile } = useAuth();
  const { sales, products } = useArtisan();
  const branding = useTicketBranding();
  const initial = {
    name: branding.businessName,
    line: branding.businessLine ?? "",
    phone: branding.phone ?? "",
    footer: branding.footer,
  };
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  // El ticket de muestra es tu venta cobrada más reciente; si aún no hay, uno de ejemplo.
  const sample: Sale = useMemo(() => {
    const latest = [...sales]
      // Una venta cobrada: es el ticket que más mandas.
      .filter(
        (s) =>
          s.status === "Entregado" && s.payment !== "Cortesía" && s.items.some((i) => i.qty > 0),
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    if (latest) return latest;
    const p = products[0];
    const price = p?.publicPrice ?? 55;
    return {
      id: "s-muestra",
      clientId: "muestra",
      clientName: "Tu cliente",
      channel: "Público",
      items: [
        {
          productId: p?.id ?? "p",
          productName: p?.name ?? "Tu producto",
          qty: 2,
          unitPrice: price,
          cost: 0,
        },
      ],
      total: price * 2,
      cost: 0,
      profit: price * 2,
      payment: "Efectivo",
      status: "Entregado",
      createdAt: new Date().toISOString(),
    } as Sale;
  }, [sales, products]);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || saving) return;
    setSaving(true);
    const { error } = await updateProfile({
      business_name: form.name.trim(),
      business_type: form.line.trim(),
      phone: form.phone.trim(),
      ticket_message: form.footer.trim() || DEFAULT_TICKET_MESSAGE,
    });
    setSaving(false);
    if (error) toast.error("No pudimos guardar los cambios. Intenta de nuevo.");
    else toast.success("Listo, así se verán tus tickets");
  };

  return (
    <div>
      <PanelHeader
        title="Tu negocio y tu ticket"
        subtitle="Así te ven tus clientes cuando les mandas un ticket. Los cambios se ven al momento."
      />
      <div className="mt-6 grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_360px] xl:gap-10">
        <form onSubmit={save} className="flex flex-col gap-5">
          <Field label="Nombre del negocio">
            <input
              value={form.name}
              onChange={set("name")}
              maxLength={60}
              required
              className={INPUT}
            />
          </Field>
          <Field label="Qué vendes" hint="Una línea corta, por ejemplo: Panadería artesanal.">
            <input value={form.line} onChange={set("line")} maxLength={60} className={INPUT} />
          </Field>
          <Field
            label="WhatsApp del negocio"
            hint="Sale en tus tickets para que te vuelvan a pedir."
          >
            <input
              value={form.phone}
              onChange={set("phone")}
              inputMode="tel"
              autoComplete="tel"
              maxLength={20}
              placeholder="33 1234 5678"
              className={INPUT}
            />
          </Field>
          <Field label="Mensaje al final del ticket">
            <input
              value={form.footer}
              onChange={set("footer")}
              maxLength={60}
              placeholder={DEFAULT_TICKET_MESSAGE}
              className={INPUT}
            />
          </Field>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={!dirty || saving || !form.name.trim()}
              className={buttonClass({ variant: "primary", size: "md" })}
            >
              {saving && <SpinnerGapIcon className="h-4 w-4 animate-spin" aria-hidden />}
              {saving ? "Guardando…" : "Guardar cambios"}
            </button>
            {dirty && !saving && (
              <button
                type="button"
                onClick={() => setForm(initial)}
                className={buttonClass({ variant: "ghost", size: "md" })}
              >
                Descartar
              </button>
            )}
          </div>
        </form>
        <div>
          <p className="mb-2 text-[12px] font-bold uppercase tracking-[0.08em] text-text-muted">
            Así se ve tu ticket
          </p>
          <div className="rounded-lg bg-surface-2 p-4 sm:p-6">
            <TicketCard
              sale={sample}
              businessName={form.name.trim() || "Tu negocio"}
              businessLine={form.line.trim() || undefined}
              phone={form.phone.trim() || undefined}
              footer={form.footer.trim() || DEFAULT_TICKET_MESSAGE}
              className="mx-auto"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function Usage({ label, used, limit }: { label: string; used: number; limit: number }) {
  const over = used > limit;
  return (
    <div className="flex flex-col gap-2">
      <p className="flex justify-between text-[14px] tabular-nums">
        <span className="font-bold">{label}</span>
        <span className={over ? "font-bold text-warning" : undefined}>
          {used} de {limit}
        </span>
      </p>
      <span className="h-2 rounded-sm bg-surface-2">
        <span
          className={clsx("block h-2 rounded-sm", over ? "bg-warning" : "bg-text-primary")}
          style={{ width: `${Math.min(100, (used / limit) * 100)}%` }}
        />
      </span>
    </div>
  );
}

const longDate = (d: Date | string) =>
  new Date(d).toLocaleDateString("es-MX", { day: "numeric", month: "long" });

function PlanSection({ products, stores }: { products: number; stores: number }) {
  const plan = usePlan();
  const [opening, setOpening] = useState(false);
  const sub = plan.subscription;
  const head =
    plan.access === "paid"
      ? {
          title: "Tienes Pro",
          subtitle: sub?.current_period_end
            ? sub.cancel_at_period_end || sub.status === "canceled"
              ? `Pro sigue activo hasta el ${longDate(sub.current_period_end)}. Después pasas a Gratis, sin perder nada.`
              : `${sub.founder ? "Precio fundador. " : ""}Se renueva el ${longDate(sub.current_period_end)}.`
            : "Gracias por apoyar a Grofit.",
        }
      : plan.access === "trial"
        ? {
            title: "Tienes Pro de prueba",
            subtitle: `Te ${plan.trialDaysLeft === 1 ? "queda 1 día" : `quedan ${plan.trialDaysLeft} días`}. Después pasas a Gratis, sin perder tus ventas.`,
          }
        : plan.access === "prelaunch"
          ? {
              title: "Tu plan: Gratis",
              subtitle:
                "Los planes salen el 12 de enero. Ese día te damos 14 días de Pro para probarlo, sin tarjeta.",
            }
          : {
              title: "Tu plan: Gratis",
              subtitle: "Vendes sin límite. Pro te da todo tu historial y sin topes.",
            };

  const portal = async () => {
    setOpening(true);
    const error = await openBillingPortal();
    setOpening(false);
    if (error) toast.error(error);
  };

  return (
    <div>
      <PanelHeader title={head.title} subtitle={head.subtitle} />
      {plan.access !== "paid" && (
        <>
          <div className="mt-6 grid gap-6 border-b border-border pb-6 md:grid-cols-2 md:gap-10">
            <Usage label="Productos" used={products} limit={FREE_LIMITS.products} />
            <div className="flex flex-col gap-2">
              <Usage label="Tiendas" used={stores} limit={FREE_LIMITS.stores} />
              {stores > FREE_LIMITS.stores && (
                <p className="text-[13px] text-text-secondary">
                  Con Gratis sigues vendiéndoles a tus {stores} tiendas. Para agregar otra vas a
                  necesitar Pro.
                </p>
              )}
            </div>
          </div>
          <p className="mt-4 text-[14px] text-text-secondary">
            {plan.access === "free"
              ? "Así va tu uso de Gratis."
              : "Estos son los límites de Gratis. Mientras tengas Pro no aplican."}
          </p>
        </>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        {plan.access === "paid" ? (
          <button
            type="button"
            onClick={portal}
            disabled={opening}
            className={buttonClass({ variant: "secondary", size: "md" })}
          >
            {opening ? "Abriendo…" : "Administrar pago y factura"}
          </button>
        ) : (
          <Link
            to="/planes"
            className={buttonClass({
              variant: plan.access === "prelaunch" ? "secondary" : "cta",
              size: "md",
            })}
          >
            {plan.access === "trial"
              ? "Quedarme con Pro"
              : plan.access === "free"
                ? "Pasar a Pro"
                : "Ver planes"}
          </Link>
        )}
      </div>
    </div>
  );
}

function SellingSection({ goal }: { goal: number }) {
  const { inventoryEnabled, setInventoryEnabled } = useArtisan();
  const { updateProfile } = useAuth();
  const [savingInventory, setSavingInventory] = useState(false);
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalValue, setGoalValue] = useState(goal ? String(goal) : "");

  const toggleInventory = async (enabled: boolean) => {
    if (savingInventory) return;
    setSavingInventory(true);
    try {
      await setInventoryEnabled(enabled);
      toast.success(
        enabled
          ? "Inventario activado: cada venta descontará piezas"
          : "Inventario apagado: vendes sin límite",
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo cambiar el inventario");
    } finally {
      setSavingInventory(false);
    }
  };

  const saveGoal = async (e: FormEvent) => {
    e.preventDefault();
    const amount = parseGoal(goalValue);
    const { error } = await updateProfile({ monthly_goal: amount ? String(amount) : "" });
    if (error) return toast.error("No pudimos guardar tu meta. Intenta de nuevo.");
    toast.success(amount ? "Meta guardada" : "Quitaste la meta del mes");
    setEditingGoal(false);
  };

  return (
    <div>
      <PanelHeader title="Inventario, meta y costos" />
      <Row
        title="Llevar inventario"
        description={
          inventoryEnabled
            ? "Cada venta descuenta piezas. Si un producto llega a 0, no se puede vender hasta que agregues más."
            : "Apagado: vendes sin límite y no se descuenta nada. Ideal si produces al día."
        }
      >
        <Switch
          checked={inventoryEnabled}
          onChange={toggleInventory}
          disabled={savingInventory}
          label="Llevar inventario"
        />
      </Row>
      {inventoryEnabled && (
        <p className="pt-3 text-[13px] text-text-muted">
          Revisa que tus productos tengan existencias.{" "}
          <Link to="/productos" className="font-semibold text-accent-text hover:underline">
            Ver productos
          </Link>
        </p>
      )}
      <Row
        title="Meta de cobro del mes"
        description="La ves en Inicio con cuánto llevas y cuánto necesitas al día."
      >
        {editingGoal ? (
          <form onSubmit={saveGoal} className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <span className="flex h-11 items-center rounded-md border border-border bg-surface px-3 focus-within:border-text-primary">
              <span className="font-bold text-text-muted">$</span>
              <input
                autoFocus
                inputMode="numeric"
                value={goalValue}
                onChange={(e) => setGoalValue(e.target.value.replace(/[^\d]/g, ""))}
                placeholder="10000"
                aria-label="Meta de cobro del mes"
                className="h-full w-28 bg-transparent pl-1.5 font-bold tabular-nums outline-none"
              />
            </span>
            <button type="submit" className={buttonClass({ variant: "primary", size: "md" })}>
              Guardar
            </button>
            <button
              type="button"
              onClick={() => setEditingGoal(false)}
              className={buttonClass({ variant: "ghost", size: "md" })}
            >
              Cancelar
            </button>
          </form>
        ) : (
          <div className="flex items-center gap-3">
            <span className="text-[18px] font-black tabular-nums">
              {goal ? formatMXN(goal) : "Sin meta"}
            </span>
            <button
              type="button"
              onClick={() => setEditingGoal(true)}
              className="h-9 text-[14px] font-bold text-accent-text hover:underline"
            >
              {goal ? "Cambiar" : "Ponerla"}
            </button>
          </div>
        )}
      </Row>
      <HourlyRateRow />
    </div>
  );
}

function HourlyRateRow() {
  const { rate } = useHourlyRate();
  const [open, setOpen] = useState(false);
  return (
    <div>
      <Row
        title="Tu hora de trabajo"
        description="Se suma al costo de los productos donde actives «Incluir mi tiempo». Si la cambias, su costo se actualiza solo."
      >
        {!open && (
          <div className="flex items-center gap-3">
            <span className="text-[18px] font-black tabular-nums">
              {rate ? (
                <>
                  {formatMXN(rate)}{" "}
                  <span className="text-[14px] font-semibold text-text-secondary">la hora</span>
                </>
              ) : (
                "Sin calcular"
              )}
            </span>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="h-9 text-[14px] font-bold text-accent-text hover:underline"
            >
              {rate ? "Cambiar" : "Calcularla"}
            </button>
          </div>
        )}
      </Row>
      {open && (
        <div className="-mt-1 mb-4 rounded-lg bg-surface-2 p-4 md:p-5">
          <HourlyRateForm compact onDone={() => setOpen(false)} onCancel={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}

function AlertsSection() {
  const { prefs, setKind, restore } = useAlertPrefs();
  const { clients } = useArtisan();
  const muted = clients.filter((c) => prefs.muted.includes(c.id));
  return (
    <div>
      <PanelHeader
        title="Avisos sobre tus clientes"
        subtitle="Lo que sale en “Para hoy”, en Clientes."
      />
      <Row title="Cuando alguien te debe" description="Notas por cobrar y consignaciones abiertas.">
        <Switch
          checked={!prefs.off.debt}
          onChange={(on) => setKind("debt", on)}
          label="Avisar cuando alguien te debe"
        />
      </Row>
      <Row
        title="Cuando alguien tarda en comprarte"
        description="Si pasa más del doble de lo que suele tardar entre compras."
      >
        <Switch
          checked={!prefs.off.late}
          onChange={(on) => setKind("late", on)}
          label="Avisar cuando alguien tarda en comprarte"
        />
      </Row>
      <div className="pt-5">
        <p className="text-[14px] font-bold">Clientes de los que no te avisamos</p>
        {muted.length === 0 ? (
          <p className="mt-1 text-[14px] text-text-muted">
            Ninguno por ahora. Puedes silenciar a alguien desde la X de su aviso.
          </p>
        ) : (
          <ul className="mt-2">
            {muted.map((c) => (
              <li
                key={c.id}
                className="flex items-center justify-between gap-3 border-b border-border-soft py-3"
              >
                <span className="text-[15px] font-semibold">{c.name}</span>
                <button
                  type="button"
                  onClick={() => restore(c.id)}
                  className="h-9 text-[14px] font-bold text-accent-text hover:underline"
                >
                  Volver a avisarme
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function DataSection() {
  const { user, isDemo } = useAuth();
  const { sales, clients, products } = useArtisan();
  const gate = usePlanGate();
  const [exporting, setExporting] = useState(false);

  const backup = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const data = await fetchArtisanData(isDemo ? undefined : user?.id);
      const blob = new Blob(
        [JSON.stringify({ exportedAt: new Date().toISOString(), ...data }, null, 2)],
        {
          type: "application/json;charset=utf-8",
        },
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `grofit_respaldo_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      toast.success("Tu respaldo está listo");
    } catch {
      toast.error("No pudimos preparar tu respaldo. Intenta de nuevo.");
    } finally {
      setExporting(false);
    }
  };

  const csvButton =
    "h-11 rounded-md border border-border bg-surface px-4 text-[14px] font-bold transition hover:border-text-primary";
  return (
    <div>
      <PanelHeader title="Tus datos" subtitle="Son tuyos. Descárgalos cuando quieras." />
      <Row
        title="Descargar en Excel"
        description="Un archivo por tipo, se abre en Excel o Google Sheets."
      >
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => gate.require("export") && exportSalesCSV(sales)}
            className={csvButton}
          >
            Ventas
          </button>
          <button
            type="button"
            onClick={() => gate.require("export") && exportClientsCSV(clients)}
            className={csvButton}
          >
            Clientes
          </button>
          <button
            type="button"
            onClick={() => gate.require("export") && exportProductsCSV(products)}
            className={csvButton}
          >
            Productos
          </button>
        </div>
      </Row>
      <Row title="Respaldo completo" description="Todo junto en un solo archivo, para guardarlo.">
        <button type="button" onClick={backup} disabled={exporting} className={csvButton}>
          {exporting ? "Preparando…" : "Descargar respaldo"}
        </button>
      </Row>
      <Row title="Historial de actividad" description="Todo lo que se registró, cobró o canceló.">
        <Link
          to="/actividad"
          className="h-9 text-[14px] font-bold text-accent-text hover:underline"
        >
          Ver historial
        </Link>
      </Row>
    </div>
  );
}

function AccountSection({ fullName, email }: { fullName: string; email: string }) {
  const { updateProfile, requestPasswordReset, signOut, isDemo } = useAuth();
  const [name, setName] = useState(fullName);
  const [editing, setEditing] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  useEffect(() => setName(fullName), [fullName]);

  const saveName = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const { error } = await updateProfile({ full_name: name.trim() });
    if (error) return toast.error("No pudimos guardar tu nombre. Intenta de nuevo.");
    toast.success("Nombre actualizado");
    setEditing(false);
  };

  const resetPassword = async () => {
    if (!email || sendingReset) return;
    if (isDemo) return toast.error("No está disponible en la prueba.");
    setSendingReset(true);
    const { error } = await requestPasswordReset(email);
    setSendingReset(false);
    if (error) toast.error("No pudimos enviar el enlace. Intenta en un momento.");
    else toast.success(`Te mandamos un enlace a ${email}`);
  };

  const initials = (fullName || "?").slice(0, 2).toUpperCase();
  const deleteMailto = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Quiero eliminar mi cuenta de Grofit")}&body=${encodeURIComponent(`Correo de la cuenta: ${email}`)}`;

  return (
    <div>
      <PanelHeader title="Tu cuenta" />
      <div className="flex flex-wrap items-center gap-4 border-b border-border-soft py-4">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-text-primary text-[14px] font-extrabold text-primary-foreground">
          {initials}
        </span>
        {editing ? (
          <form onSubmit={saveName} className="flex flex-1 flex-wrap items-center gap-2">
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-label="Tu nombre"
              maxLength={100}
              className={clsx(INPUT, "h-11 max-w-[320px]")}
            />
            <button type="submit" className={buttonClass({ variant: "primary", size: "md" })}>
              Guardar
            </button>
            <button
              type="button"
              onClick={() => {
                setName(fullName);
                setEditing(false);
              }}
              className={buttonClass({ variant: "ghost", size: "md" })}
            >
              Cancelar
            </button>
          </form>
        ) : (
          <>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[16px] font-bold">{fullName}</p>
              <p className="truncate text-[14px] text-text-secondary">{email}</p>
            </div>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="h-9 text-[14px] font-bold text-accent-text hover:underline"
            >
              Cambiar nombre
            </button>
          </>
        )}
      </div>
      <Row
        title="Contraseña"
        description="Te mandamos un enlace seguro a tu correo para cambiarla."
      >
        <button
          type="button"
          onClick={resetPassword}
          disabled={sendingReset}
          className="h-11 rounded-md border border-border bg-surface px-4 text-[14px] font-bold transition hover:border-text-primary"
        >
          {sendingReset ? "Enviando…" : "Enviar enlace"}
        </button>
      </Row>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 py-5">
        <button
          type="button"
          onClick={() => setSignOutOpen(true)}
          className="h-11 text-[15px] font-bold underline-offset-4 hover:underline"
        >
          Cerrar sesión
        </button>
        <a
          href={deleteMailto}
          className="text-[14px] text-text-muted underline-offset-4 hover:underline"
        >
          Eliminar mi cuenta
        </a>
      </div>

      <Modal
        open={signOutOpen}
        onClose={() => !signingOut && setSignOutOpen(false)}
        title="¿Cerrar sesión?"
        description="Para volver a usar Grofit tendrás que entrar otra vez."
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSignOutOpen(false)}
              disabled={signingOut}
              className={buttonClass({ variant: "secondary", size: "md" })}
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={signingOut}
              onClick={async () => {
                setSigningOut(true);
                try {
                  await signOut();
                } finally {
                  setSigningOut(false);
                  setSignOutOpen(false);
                }
              }}
              className={buttonClass({ variant: "danger", size: "md" })}
            >
              {signingOut ? "Cerrando…" : "Cerrar sesión"}
            </button>
          </div>
        }
      >
        {null}
      </Modal>
    </div>
  );
}

function HelpSection() {
  const { user, isDemo } = useAuth();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const mailto = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Ayuda con Grofit")}`;

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const message = text.trim();
    if (!message || sending) return;
    setSending(true);
    try {
      if (!isDemo) {
        const { error } = await supabase.from("feedback").insert({
          user_id: user?.id,
          email: user?.email,
          message,
          created_at: new Date().toISOString(),
        });
        if (error) throw error;
      }
      toast.success("Gracias, ya nos llegó tu reporte");
      setText("");
      setOpen(false);
    } catch {
      toast.error("No pudimos enviarlo. Escríbenos por correo y no pierdas el texto.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <PanelHeader title="Ayuda" subtitle="¿Algo no funciona o tienes una idea? Cuéntanos." />
      <Row title="Escríbenos" description={SUPPORT_EMAIL}>
        <a href={mailto} className={buttonClass({ variant: "secondary", size: "md" })}>
          Mandar correo
        </a>
      </Row>
      <Row
        title="Reportar un problema"
        description="Sin salir de Grofit. Dinos qué estabas haciendo y qué pasó."
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={buttonClass({ variant: "secondary", size: "md" })}
        >
          Reportar
        </button>
      </Row>

      <Modal
        open={open}
        onClose={() => !sending && setOpen(false)}
        title="Reportar un problema"
        description="Cuéntanos qué estabas haciendo, qué esperabas y qué pasó."
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              disabled={sending}
              className={buttonClass({ variant: "secondary", size: "md" })}
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="report-form"
              disabled={sending || !text.trim()}
              className={buttonClass({ variant: "primary", size: "md" })}
            >
              {sending ? "Enviando…" : "Enviar reporte"}
            </button>
          </div>
        }
      >
        <form id="report-form" onSubmit={send}>
          <label htmlFor="report-text" className="sr-only">
            Qué pasó
          </label>
          <textarea
            id="report-text"
            rows={6}
            maxLength={1000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Ejemplo: estaba registrando una venta y…"
            className="min-h-36 w-full resize-y rounded-md border border-border bg-surface p-3 text-[16px] leading-6 outline-none focus:border-text-primary"
          />
          <p className="mt-1 text-right text-[12px] text-text-muted">{text.length}/1000</p>
        </form>
      </Modal>
    </div>
  );
}
