import { createFileRoute } from "@tanstack/react-router";
import { Page } from "@/components/ui/page";
import { useMemo, useState } from "react";
import {
  ArrowsLeftRightIcon,
  CaretRightIcon,
  MagnifyingGlassIcon,
  ReceiptIcon,
  StorefrontIcon,
  XIcon,
} from "@phosphor-icons/react";
import { clsx } from "clsx";

import { DataLoadError, DataLoadSkeleton } from "@/components/artisan/DataLoadState";
import { PeriodPicker } from "@/components/dashboard/PeriodPicker";
import { useSaleDrawer } from "@/components/sales/SaleDrawer";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button-styles";
import { formatMXN, formatMXNc, type Sale } from "@/lib/artisan-data";
import { useArtisan } from "@/lib/artisan-store";
import type { DateRange } from "@/lib/date-range";
import { saleStatus } from "@/lib/sale-display";
import {
  groupByDay,
  isInPeriod,
  matchesFilter,
  matchesSearch,
  periodPhrase,
  returnedPieces,
  saleAmount,
  summarize,
  type FeedFilter,
  type FeedPeriod,
} from "@/lib/sales-feed";

export const Route = createFileRoute("/ventas")({
  head: () => ({ meta: [{ title: "Ventas — Grofit" }] }),
  component: VentasPage,
});

const DAYS_PER_PAGE = 14;

const FILTERS: { key: FeedFilter; label: string; empty: string; within: string }[] = [
  { key: "todas", label: "Todas", empty: "", within: "" },
  {
    key: "por-cobrar",
    label: "Por cobrar",
    empty: "No te deben nada. Todas tus notas están cobradas.",
    within: "entre tus notas por cobrar",
  },
  {
    key: "con-cambio",
    label: "Con cambio",
    empty: "No te regresaron piezas",
    within: "entre las ventas con cambio",
  },
  {
    key: "mostrador",
    label: "Mostrador",
    empty: "No vendiste en mostrador",
    within: "entre las ventas de mostrador",
  },
  {
    key: "transferencia",
    label: "Transferencia",
    empty: "No te pagaron por transferencia",
    within: "entre los pagos por transferencia",
  },
];

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const time = (iso: string) =>
  new Date(iso).toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" });

function itemsLine(s: Sale) {
  const sold = s.items.filter((i) => i.qty > 0);
  if (sold.length === 0) {
    const changes = s.items.filter((i) => (i.returnQty ?? 0) > 0);
    return `Solo cambio: ${changes.map((i) => `${i.productName} ×${i.returnQty}`).join(", ")}`;
  }
  return sold.map((i) => `${i.productName} ×${i.qty}`).join(", ");
}

/** Solo se marca lo que pide atención: lo cobrado es lo normal. */
function attentionBadge(s: Sale) {
  const status = saleStatus(s);
  if (status.label === "Cobrada") return null;
  return status;
}

function VentasPage() {
  const { sales, isLoading, loadError } = useArtisan();
  const saleDrawer = useSaleDrawer();

  const [period, setPeriod] = useState<FeedPeriod>("Mes");
  const [range, setRange] = useState<DateRange | null>(null);
  const [filter, setFilter] = useState<FeedFilter>("todas");
  const [query, setQuery] = useState("");
  const [daysShown, setDaysShown] = useState(DAYS_PER_PAGE);
  const [openWalkIns, setOpenWalkIns] = useState<Set<string>>(new Set());

  const now = useMemo(() => new Date(), []);
  const inPeriod = useMemo(
    () => sales.filter((s) => isInPeriod(s.createdAt, period, range, now)),
    [sales, period, range, now],
  );
  const allPending = useMemo(() => sales.filter((s) => s.status === "Pendiente"), [sales]);
  const summary = useMemo(() => summarize(inPeriod), [inPeriod]);
  const pendingTotal = allPending.reduce((n, s) => n + saleAmount(s), 0);

  // "Por cobrar" muestra las notas abiertas de cualquier fecha: lo que te deben no caduca.
  const base = filter === "por-cobrar" ? sales : inPeriod;
  const visible = useMemo(
    () => base.filter((s) => matchesFilter(s, filter) && matchesSearch(s, query)),
    [base, filter, query],
  );
  const days = useMemo(() => groupByDay(visible, now), [visible, now]);
  const shownDays = days.slice(0, daysShown);
  const orderedIds = useMemo(
    () =>
      shownDays.flatMap((d) => [
        ...d.sales.map((s) => s.id),
        ...(d.walkIn && openWalkIns.has(d.key) ? d.walkIn.sales.map((s) => s.id) : []),
      ]),
    [shownDays, openWalkIns],
  );

  const counts = useMemo(() => {
    const c: Record<FeedFilter, number> = {
      todas: inPeriod.length,
      "por-cobrar": allPending.length,
      "con-cambio": 0,
      mostrador: 0,
      transferencia: 0,
    };
    for (const s of inPeriod) {
      if (matchesFilter(s, "con-cambio")) c["con-cambio"] += 1;
      if (matchesFilter(s, "mostrador")) c.mostrador += 1;
      if (matchesFilter(s, "transferencia")) c.transferencia += 1;
    }
    return c;
  }, [inPeriod, allPending]);

  const phrase = periodPhrase(period, now);
  const openSale = (s: Sale) =>
    saleDrawer?.openSale(s.id, orderedIds.includes(s.id) ? orderedIds : [s.id]);
  const pickFilter = (f: FeedFilter) => {
    setFilter((cur) => (cur === f && f !== "todas" ? "todas" : f));
    setDaysShown(DAYS_PER_PAGE);
  };
  const toggleWalkIn = (key: string) =>
    setOpenWalkIns((cur) => {
      const next = new Set(cur);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  if (loadError) return <DataLoadError message={loadError} />;
  if (isLoading) return <DataLoadSkeleton variant="table" title="Cargando ventas" />;

  if (sales.length === 0) {
    return (
      <Page className="mx-auto flex max-w-[560px] flex-col items-center gap-3 py-20 text-center">
        <ReceiptIcon className="h-8 w-8 text-text-muted" />
        <h1 className="font-display text-[24px] font-black">Aquí verás cada venta, día por día</h1>
        <p className="text-[15px] text-text-secondary">
          Todavía no registras ninguna. La primera toma menos de un minuto.
        </p>
      </Page>
    );
  }

  const activeFilter = FILTERS.find((f) => f.key === filter)!;

  return (
    <Page className="flex flex-col gap-5">
      <header>
        <h1 className="font-display text-[28px] font-black leading-tight tracking-[-0.02em] sm:text-[36px]">
          Ventas
        </h1>
        <p className="mt-1 text-[15px] text-text-secondary">
          Tu libreta, día por día. Toca una venta para ver su ticket o cobrarla.
        </p>
      </header>

      {/* Resumen del periodo */}
      <section
        aria-label="Resumen"
        className="grid grid-cols-2 border-y border-border border-t-text-primary [border-top-width:2px] lg:grid-cols-4"
      >
        <SummaryCell
          label={`Vendiste ${phrase}`}
          value={formatMXN(summary.total)}
          sub={
            summary.count === 0
              ? "Sin ventas en este periodo"
              : `${plural(summary.count, "venta", "ventas")}${summary.clients ? ` · ${plural(summary.clients, "cliente", "clientes")}` : ""}`
          }
        />
        <SummaryCell
          label="Por cobrar"
          value={formatMXN(pendingTotal)}
          sub={
            allPending.length === 0
              ? "Todo cobrado"
              : `${plural(allPending.length, "nota", "notas")} · Ver`
          }
          tone={allPending.length === 0 ? "success" : "warning"}
          onClick={allPending.length ? () => pickFilter("por-cobrar") : undefined}
        />
        <SummaryCell
          label="Ticket promedio"
          value={summary.average ? formatMXN(summary.average) : "—"}
          sub="por venta"
        />
        <SummaryCell
          label="Te regresaron"
          value={plural(summary.returned, "pieza", "piezas")}
          sub={
            summary.returned === 0
              ? "Sin cambios"
              : `en ${plural(summary.salesWithChanges, "venta", "ventas")} · Ver cuáles`
          }
          onClick={summary.returned ? () => pickFilter("con-cambio") : undefined}
        />
      </section>

      {/* Periodo, búsqueda y filtros */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <PeriodPicker
          value={period}
          range={range}
          onChange={(value, r) => {
            setPeriod(value);
            if (r) setRange(r);
            setDaysShown(DAYS_PER_PAGE);
          }}
        />
        <label className="flex h-11 min-w-0 items-center lg:flex-1 gap-2 rounded-md border border-border px-3 focus-within:border-text-primary">
          <MagnifyingGlassIcon className="h-4 w-4 shrink-0 text-text-muted" />
          <span className="sr-only">Buscar ventas</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Busca cliente, producto o folio"
            className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-text-muted [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              aria-label="Borrar búsqueda"
              onClick={() => setQuery("")}
              className="flex h-8 w-8 items-center justify-center rounded-md text-text-muted hover:bg-surface-2"
            >
              <XIcon className="h-4 w-4" />
            </button>
          )}
        </label>
      </div>

      <div
        role="group"
        aria-label="Filtrar ventas"
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0"
      >
        {FILTERS.map((f) => {
          const on = filter === f.key;
          return (
            <button
              key={f.key}
              type="button"
              aria-pressed={on}
              onClick={() => pickFilter(f.key)}
              className={clsx(
                "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[14px] font-semibold transition",
                on
                  ? "border-text-primary bg-text-primary text-primary-foreground"
                  : "border-border bg-surface hover:border-text-primary",
              )}
            >
              {f.label}
              <span
                className={clsx(
                  "font-medium tabular-nums",
                  on ? "text-primary-foreground/70" : "text-text-muted",
                )}
              >
                {counts[f.key]}
              </span>
            </button>
          );
        })}
      </div>

      {filter === "por-cobrar" && visible.length > 0 && (
        <p className="-mt-2 text-[13px] text-text-muted">Notas abiertas de cualquier fecha.</p>
      )}

      {/* Libreta */}
      {shownDays.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-lg bg-surface-2 px-5 py-6">
          <p className="text-[15px] text-text-secondary">
            {query
              ? `Nada coincide con “${query.trim()}”${activeFilter.within ? ` ${activeFilter.within}` : ` ${phrase}`}.`
              : filter === "todas"
                ? `No registraste ventas ${phrase}.`
                : filter === "por-cobrar"
                  ? activeFilter.empty
                  : `${activeFilter.empty} ${phrase}.`}
          </p>
          {(query || filter !== "todas") && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setFilter("todas");
              }}
              className={buttonClass({ variant: "secondary", size: "sm" })}
            >
              Ver todas las ventas
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col">
          {shownDays.map((day) => (
            <section key={day.key} aria-labelledby={`day-${day.key}`} className="flex flex-col">
              <div className="flex items-baseline justify-between gap-3 border-b-2 border-text-primary pb-2 pt-6 md:px-3">
                <h2 id={`day-${day.key}`} className="text-[15px] font-bold md:text-[17px]">
                  {day.label}
                </h2>
                <p className="shrink-0 text-[13px] text-text-secondary md:text-[14px]">
                  <strong className="text-[15px] text-text-primary tabular-nums md:text-[16px]">
                    {formatMXN(day.total)}
                  </strong>{" "}
                  · {plural(day.count, "venta", "ventas")}
                </p>
              </div>
              <ul>
                {day.sales.map((s) => (
                  <SaleRow
                    key={s.id}
                    sale={s}
                    active={saleDrawer?.activeId === s.id}
                    onOpen={() => openSale(s)}
                  />
                ))}
                {day.walkIn && (
                  <>
                    <li>
                      <button
                        type="button"
                        aria-expanded={openWalkIns.has(day.key)}
                        onClick={() => toggleWalkIn(day.key)}
                        className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border-soft py-3 text-left transition hover:bg-surface-2 md:grid-cols-[76px_minmax(0,1fr)_auto_20px] md:gap-4 md:px-3"
                      >
                        <span className="hidden text-[13px] text-text-muted md:block">
                          Todo el día
                        </span>
                        <span className="min-w-0">
                          <span className="flex items-center gap-1.5 text-[15px] font-bold">
                            <StorefrontIcon className="h-4 w-4 shrink-0" />
                            Mostrador · {plural(day.walkIn.sales.length, "venta", "ventas")}
                          </span>
                          <span className="block truncate text-[13px] text-text-secondary">
                            {topProducts(day.walkIn.sales)}
                          </span>
                        </span>
                        <span className="text-right">
                          <span className="block text-[16px] font-extrabold tabular-nums">
                            {formatMXN(day.walkIn.total)}
                          </span>
                          <span className="text-[12px] font-semibold text-accent-text">
                            {openWalkIns.has(day.key)
                              ? "Ocultar"
                              : `Ver las ${day.walkIn.sales.length}`}
                          </span>
                        </span>
                        <CaretRightIcon
                          className={clsx(
                            "hidden h-4 w-4 text-text-muted transition-transform md:block",
                            openWalkIns.has(day.key) && "rotate-90",
                          )}
                        />
                      </button>
                    </li>
                    {openWalkIns.has(day.key) &&
                      day.walkIn.sales.map((s) => (
                        <SaleRow
                          key={s.id}
                          sale={s}
                          nested
                          active={saleDrawer?.activeId === s.id}
                          onOpen={() => openSale(s)}
                        />
                      ))}
                  </>
                )}
              </ul>
            </section>
          ))}
        </div>
      )}

      {days.length > daysShown && (
        <button
          type="button"
          onClick={() => setDaysShown((n) => n + DAYS_PER_PAGE)}
          className={buttonClass({ variant: "secondary", className: "self-center" })}
        >
          Ver días anteriores
        </button>
      )}
    </Page>
  );
}

/** "Pan pita, Chile de cacahuate y 3 más" (por piezas vendidas). */
function topProducts(list: Sale[]) {
  const byProduct = new Map<string, number>();
  for (const s of list)
    for (const i of s.items)
      byProduct.set(i.productName, (byProduct.get(i.productName) ?? 0) + i.qty);
  const names = [...byProduct.entries()].sort((a, b) => b[1] - a[1]).map(([n]) => n);
  if (names.length <= 2) return names.join(" y ");
  return `${names.slice(0, 2).join(", ")} y ${names.length - 2} más`;
}

function SaleRow({
  sale,
  active,
  nested = false,
  onOpen,
}: {
  sale: Sale;
  active: boolean;
  nested?: boolean;
  onOpen: () => void;
}) {
  const badge = attentionBadge(sale);
  const returned = returnedPieces(sale);
  const soldSomething = sale.items.some((i) => i.qty > 0);
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${sale.clientName}, ${formatMXNc(saleAmount(sale))}. Ver venta`}
        className={clsx(
          "grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border-soft py-3 text-left transition hover:bg-surface-2 md:grid-cols-[76px_minmax(0,1fr)_auto_110px_20px] md:gap-4 md:px-3",
          nested && "bg-surface-2/60 pl-4 md:pl-6",
          active && "bg-surface-2 shadow-[inset_3px_0_0_#111111]",
        )}
      >
        <span className="hidden text-[13px] text-text-muted tabular-nums md:block">
          {time(sale.createdAt)}
        </span>
        <span className="min-w-0">
          <span className="flex min-w-0 items-center gap-2">
            <span className="truncate text-[15px] font-bold">{sale.clientName}</span>
            {badge && (
              <Badge tone={badge.tone} className="md:hidden">
                {badge.label}
              </Badge>
            )}
          </span>
          <span className="flex min-w-0 gap-2 text-[13px] text-text-secondary">
            <span className="md:hidden">{time(sale.createdAt)} ·</span>
            <span className="truncate">{itemsLine(sale)}</span>
            {returned > 0 && soldSomething && (
              <span className="inline-flex shrink-0 items-center gap-1 text-warning">
                <ArrowsLeftRightIcon className="h-3.5 w-3.5" aria-hidden />
                {returned} de cambio
              </span>
            )}
          </span>
        </span>
        <span className="hidden md:block">
          {badge && <Badge tone={badge.tone}>{badge.label}</Badge>}
        </span>
        <span className="text-right">
          <span className="block text-[16px] font-extrabold tabular-nums">
            {formatMXN(saleAmount(sale))}
          </span>
          <span className="hidden text-[12px] text-text-muted md:block">
            {sale.status === "Pendiente" ? "Sin cobrar" : soldSomething ? sale.payment : "—"}
          </span>
        </span>
        <CaretRightIcon className="hidden h-4 w-4 text-text-muted md:block" aria-hidden />
      </button>
    </li>
  );
}

function SummaryCell({
  label,
  value,
  sub,
  tone = "neutral",
  onClick,
}: {
  label: string;
  value: string;
  sub: string;
  tone?: "neutral" | "success" | "warning";
  onClick?: () => void;
}) {
  const subColor =
    tone === "success"
      ? "text-success"
      : tone === "warning"
        ? "text-warning font-semibold"
        : "text-text-muted";
  const body = (
    <>
      <span className="block text-[13px] text-text-secondary">{label}</span>
      <span className="mt-1 block truncate font-display text-[24px] font-black leading-tight tracking-[-0.02em] tabular-nums md:text-[28px]">
        {value}
      </span>
      <span className={clsx("block truncate text-[13px]", subColor)}>{sub}</span>
    </>
  );
  const cls =
    "min-w-0 border-border py-4 pr-4 text-left [&:nth-child(even)]:border-l [&:nth-child(even)]:pl-4 [&:nth-child(-n+2)]:border-b lg:border-l lg:pl-5 lg:first:border-l-0 lg:first:pl-0 lg:[&:nth-child(-n+2)]:border-b-0";
  return onClick ? (
    <button type="button" onClick={onClick} className={clsx(cls, "transition hover:bg-surface-2")}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}
