import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Page } from "@/components/ui/page";
import { useMemo, useState, type ReactNode } from "react";
import { CaretLeftIcon, CaretRightIcon, PlusIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import { useSaleDrawer } from "@/components/sales/SaleDrawer";
import { CobrarSheet } from "@/components/sales/CobrarSheet";
import { DataLoadError, DataLoadSkeleton } from "@/components/artisan/DataLoadState";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button-styles";
import { SectionHeader } from "@/components/ui/section-header";
import { useArtisan } from "@/lib/artisan-store";
import { formatMXN, type Sale } from "@/lib/artisan-data";
import { lastSaleLabel, saleItemsSummary, saleStatus } from "@/lib/sale-display";
import { clientInsights, HIGH_RETURN_PCT } from "@/lib/client-insights";
import { useAlertPrefs } from "@/lib/use-alert-prefs";

export const Route = createFileRoute("/clientes_/$clientId")({
  head: () => ({ meta: [{ title: "Cliente — Grofit" }] }),
  component: ClientDetail,
});

const PAGE = 20;
const ROW =
  "grid items-center gap-3 grid-cols-[minmax(0,1fr)_auto_16px] md:grid-cols-[110px_minmax(0,1fr)_120px_96px_16px] md:gap-4";
const HEAD = "text-[11px] font-bold uppercase tracking-[0.08em] text-text-muted";

/** Productos de la nota; si solo hubo cambios, lo dice en vez de quedar vacío. */
function itemsText(sale: Sale) {
  const { sold, changes } = saleItemsSummary(sale);
  if (sold && changes) return `${sold} · Cambio: ${changes}`;
  if (sold) return sold;
  return changes ? `Solo cambio: ${changes}` : "Sin productos";
}

const dayLabel = (iso: string) => {
  const s = new Date(iso).toLocaleDateString("es-MX", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  return (s.charAt(0).toUpperCase() + s.slice(1)).replace(/\./g, "").replace(",", "");
};
const monthYear = (iso: string) =>
  new Date(iso).toLocaleDateString("es-MX", { month: "long", year: "numeric" });

function ClientDetail() {
  const { clientId } = Route.useParams();
  const { clients, sales, setDraft, isLoading, loadError } = useArtisan();
  const saleDrawer = useSaleDrawer();
  const navigate = useNavigate();
  const [range, setRange] = useState<"month" | "all">("month");
  const [visible, setVisible] = useState(PAGE);
  const [saleToCobrar, setSaleToCobrar] = useState<Sale | null>(null);
  const alerts = useAlertPrefs();

  const client = clients.find((c) => c.id === clientId);
  const clientSales = useMemo(
    () =>
      sales
        .filter((s) => s.clientId === clientId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [sales, clientId],
  );
  const insight = useMemo(
    () => (client ? clientInsights([client], clientSales)[0] : null),
    [client, clientSales],
  );

  const products = useMemo(() => {
    const map = new Map<string, { name: string; qty: number }>();
    for (const s of clientSales)
      for (const i of s.items) {
        if (i.qty <= 0) continue;
        const cur = map.get(i.productId) ?? { name: i.productName, qty: 0 };
        cur.qty += i.qty;
        map.set(i.productId, cur);
      }
    return [...map.values()].sort((a, b) => b.qty - a.qty).slice(0, 5);
  }, [clientSales]);

  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
  const monthSales = clientSales.filter((s) => s.createdAt >= monthStart);
  // Si este mes no hay ventas, mostramos todo para que la sección no quede vacía.
  const effectiveRange = range === "month" && monthSales.length === 0 ? "all" : range;
  const listed = effectiveRange === "month" ? monthSales : clientSales;
  const shown = listed.slice(0, visible);
  const shownIds = shown.map((s) => s.id);

  if (loadError) return <DataLoadError message={loadError} />;
  if (isLoading) return <DataLoadSkeleton variant="detail" title="Cargando cliente" />;
  if (!client || !insight) {
    return (
      <Page className="flex h-[50vh] flex-col items-center justify-center gap-4">
        <p className="text-text-muted">No encontramos a este cliente.</p>
        <Link to="/clientes" className={buttonClass({ variant: "secondary", size: "md" })}>
          Volver a clientes
        </Link>
      </Page>
    );
  }

  const i = insight;
  const isStore = client.channel === "PDV";
  const shortName = client.name.length > 18 ? "este cliente" : client.name;
  const startSale = () => {
    setDraft((d) => ({ ...d, client, priceMode: isStore ? "distributor" : "public" }));
    navigate({ to: "/nueva-venta" });
  };
  const nextVisit =
    i.every && i.daysSince !== null && i.state !== "gone"
      ? i.daysSince >= i.every
        ? i.state === "late"
          ? `Lleva ${i.daysSince} días sin comprarte`
          : "Le toca hoy"
        : i.every - i.daysSince === 1
          ? "Le toca otra vez mañana"
          : `Le toca en ${i.every - i.daysSince} días`
      : i.state === "gone"
        ? "Ya no te compra"
        : "Aún hay pocas ventas para saberlo";
  const highReturn = i.returnPct >= HIGH_RETURN_PCT && i.soldPieces > 0;
  const maxQty = Math.max(1, ...products.map((p) => p.qty));

  return (
    <Page className="space-y-6">
      <Link
        to="/clientes"
        className="inline-flex h-9 items-center gap-1 text-[14px] font-bold text-accent-text hover:underline"
      >
        <CaretLeftIcon className="h-4 w-4" weight="bold" /> Clientes
      </Link>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-[28px] font-black leading-tight tracking-[-0.02em] md:text-[34px]">
            {client.name}
          </h1>
          <p className="mt-1.5 text-[15px] text-text-secondary">
            {isStore ? "Tienda" : "Cliente final"}
            {i.firstAt && <> · Te compra desde {monthYear(i.firstAt)}</>}
            {i.lastAt && <> · Última venta: {lastSaleLabel(i.lastAt).toLowerCase()}</>}
          </p>
        </div>
        <button
          type="button"
          onClick={startSale}
          className={buttonClass({ variant: "cta", size: "md", className: "w-full sm:w-auto" })}
        >
          <PlusIcon className="h-4 w-4" weight="bold" />
          Venta para {shortName}
        </button>
      </div>

      {alerts.prefs.muted.includes(client.id) && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-text-muted">
          No te avisamos de este cliente en “Para hoy”.
          <button
            type="button"
            onClick={() => alerts.restore(client.id)}
            className="h-9 font-bold text-accent-text hover:underline"
          >
            Volver a avisarme
          </button>
        </p>
      )}

      {(i.state === "late" || (i.state === "ok" && highReturn)) && (
        <p className="rounded-lg bg-warning-bg px-4 py-3 text-[15px]">
          {i.state === "late" ? (
            <>
              <strong>Lleva {i.daysSince} días sin comprarte.</strong> Suele comprarte cada{" "}
              {i.every} días.
            </>
          ) : null}
          {highReturn && (
            <> Te regresa {i.returnPct} % de lo que le dejas: quizá le estás dejando de más.</>
          )}
        </p>
      )}

      <section
        aria-label="Resumen del cliente"
        className="grid grid-cols-2 border-y border-border border-t-text-primary [border-top-width:2px] lg:grid-cols-4"
      >
        <Stat label="Te ha comprado" value={formatMXN(i.total)} className="pl-0">
          {i.count} {i.count === 1 ? "venta" : "ventas"} · {formatMXN(i.monthTotal)} este mes
        </Stat>
        <Stat
          label="Te debe"
          value={formatMXN(i.debt)}
          className="border-l border-border pl-4 lg:pl-5"
        >
          {i.debt > 0 ? (
            <button
              type="button"
              onClick={() => setSaleToCobrar(i.debtSales[0])}
              className="font-bold text-accent-text hover:underline"
            >
              {i.debtSales.length} {i.debtSales.length === 1 ? "nota" : "notas"} · Cobrar
            </button>
          ) : (
            <span className="font-bold text-success">Todo cobrado</span>
          )}
        </Stat>
        <Stat
          label="Te regresa"
          value={i.soldPieces > 0 ? `${i.returnPct} %` : "—"}
          valueClass={highReturn ? "text-warning" : undefined}
          className="border-t border-border pl-0 lg:border-l lg:border-t-0 lg:pl-5"
        >
          {i.returnedPieces} {i.returnedPieces === 1 ? "pieza" : "piezas"} de cambio en total
        </Stat>
        <Stat
          label="Compra cada"
          value={i.every ? (i.every === 1 ? "Diario" : `${i.every} días`) : "—"}
          className="border-l border-t border-border pl-4 lg:border-t-0 lg:pl-5"
        >
          {nextVisit}
        </Stat>
      </section>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-12">
        <section className="flex flex-col gap-4 border-t-2 border-text-primary pt-5">
          <SectionHeader title="Lo que más te compra" subtitle="Piezas entregadas en total" />
          {products.length === 0 ? (
            <p className="rounded-lg bg-surface-2 px-4 py-5 text-[14px] text-text-muted">
              Todavía no le has vendido.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {products.map((p, idx) => (
                <li
                  key={p.name}
                  className="grid grid-cols-[minmax(0,140px)_minmax(0,1fr)_44px] items-center gap-3 tabular-nums"
                >
                  <span className="truncate text-[14px]">{p.name}</span>
                  <span className="h-3 rounded-sm bg-surface-2">
                    <span
                      className={clsx(
                        "animate-bar-in block h-3 rounded-sm",
                        idx === 0 ? "bg-cta" : "bg-text-primary",
                      )}
                      style={{ width: `${Math.max(3, (p.qty / maxQty) * 100)}%` }}
                    />
                  </span>
                  <span className="text-right text-[14px] font-bold">{p.qty}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="flex flex-col gap-3 border-t-2 border-text-primary pt-5">
          <SectionHeader
            title="Sus ventas"
            subtitle="Toca una para ver su ticket"
            action={
              <div
                role="tablist"
                aria-label="Periodo"
                className="inline-flex rounded-md bg-surface-2 p-0.5"
              >
                {(
                  [
                    ["month", "Este mes"],
                    ["all", "Todo"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={effectiveRange === key}
                    onClick={() => {
                      setRange(key);
                      setVisible(PAGE);
                    }}
                    className={clsx(
                      "h-9 rounded px-3 text-[13px] font-bold transition",
                      effectiveRange === key
                        ? "bg-surface shadow-[0_1px_2px_rgba(17,17,17,0.08)]"
                        : "text-text-secondary",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            }
          />
          {listed.length === 0 ? (
            <p className="rounded-lg bg-surface-2 px-4 py-5 text-[14px] text-text-muted">
              Todavía no hay ventas con este cliente.
            </p>
          ) : (
            <div>
              <div className={clsx(ROW, "border-b border-border pb-2")}>
                <span className={HEAD}>Fecha</span>
                <span className={clsx(HEAD, "hidden md:block")}>Productos</span>
                <span className={clsx(HEAD, "hidden md:block")}>Pago</span>
                <span className={clsx(HEAD, "text-right")}>Total</span>
                <span />
              </div>
              <ul>
                {shown.map((s) => {
                  const st = saleStatus(s);
                  const pending = st.label !== "Cobrada";
                  return (
                    <li key={s.id}>
                      <button
                        type="button"
                        onClick={() => saleDrawer?.openSale(s.id, shownIds)}
                        className={clsx(
                          ROW,
                          "w-full border-b border-border-soft py-3 text-left tabular-nums transition hover:bg-surface-2",
                          saleDrawer?.activeId === s.id && "bg-surface-2",
                        )}
                      >
                        <span className="min-w-0">
                          <span className="block text-[14px] font-semibold">
                            {dayLabel(s.createdAt)}
                          </span>
                          <span className="block truncate text-[13px] text-text-muted md:hidden">
                            {itemsText(s)}
                          </span>
                        </span>
                        <span
                          className="hidden truncate text-[14px] text-text-secondary md:block"
                          title={itemsText(s)}
                        >
                          {itemsText(s)}
                        </span>
                        <span className="hidden md:block">
                          {pending ? (
                            <Badge tone={st.tone}>{st.label}</Badge>
                          ) : (
                            <span className="text-[14px] text-text-secondary">{s.payment}</span>
                          )}
                        </span>
                        <span className="text-right text-[15px] font-extrabold">
                          {formatMXN(s.payment === "Cortesía" ? 0 : s.total)}
                        </span>
                        <CaretRightIcon className="h-4 w-4 text-text-muted" aria-hidden />
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[13px] text-text-muted">
                <p>
                  {listed.length} {listed.length === 1 ? "venta" : "ventas"}
                  {effectiveRange === "month" ? " este mes" : " en total"}
                </p>
                {listed.length > visible && (
                  <button
                    type="button"
                    onClick={() => setVisible((v) => v + PAGE)}
                    className={buttonClass({ variant: "secondary", size: "md" })}
                  >
                    Ver {Math.min(PAGE, listed.length - visible)} más
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      <CobrarSheet sale={saleToCobrar} onClose={() => setSaleToCobrar(null)} />
    </Page>
  );
}

function Stat({
  label,
  value,
  valueClass,
  className,
  children,
}: {
  label: string;
  value: string;
  valueClass?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={clsx("py-4 pr-4", className)}>
      <p className="text-[13px] text-text-secondary">{label}</p>
      <p
        className={clsx(
          "mt-0.5 font-display text-[26px] font-black leading-tight tracking-[-0.02em] tabular-nums md:text-[30px]",
          valueClass,
        )}
      >
        {value}
      </p>
      <p className="mt-0.5 text-[13px] text-text-muted">{children}</p>
    </div>
  );
}
