import { createFileRoute, Link } from "@tanstack/react-router";
import { Page } from "@/components/ui/page";
import { useMemo, useState } from "react";
import { CaretRightIcon, MagnifyingGlassIcon, PlusIcon, XIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import { buttonClass } from "@/components/ui/button-styles";
import { AddClientSheet } from "@/components/artisan/AddClientSheet";
import { CobrarSheet } from "@/components/sales/CobrarSheet";
import { DataLoadError, DataLoadSkeleton } from "@/components/artisan/DataLoadState";
import { useArtisan } from "@/lib/artisan-store";
import { formatMXN, isWalkInClient, type Sale } from "@/lib/artisan-data";
import { lastSaleLabel } from "@/lib/sale-display";
import { useAlertPrefs } from "@/lib/use-alert-prefs";
import {
  alertVisibility,
  clientInsights,
  everyLabel,
  HIGH_RETURN_PCT,
  sortByUrgency,
  type ClientInsight,
} from "@/lib/client-insights";

export const Route = createFileRoute("/clientes")({
  head: () => ({ meta: [{ title: "Clientes — Grofit" }] }),
  component: Clientes,
});

type Tab = "todos" | "PDV" | "Público";
type Sort = "urgente" | "mes" | "nombre";
const PAGE = 20;

/** Desktop: tabla completa. Celular: nombre + una línea de contexto + monto. */
const ROW =
  "grid items-center gap-3 grid-cols-[minmax(0,1fr)_auto_16px] md:grid-cols-[minmax(0,2fr)_140px_120px_110px_100px_100px_16px] md:gap-4";
const HEAD = "text-[11px] font-bold uppercase tracking-[0.08em] text-text-muted";

function Clientes() {
  const { clients, sales, addClient, isLoading, loadError } = useArtisan();
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<Tab>("todos");
  const [sort, setSort] = useState<Sort>("urgente");
  const [visible, setVisible] = useState(PAGE);
  const [showAddForm, setShowAddForm] = useState(false);
  const [saleToCobrar, setSaleToCobrar] = useState<Sale | null>(null);

  const insights = useMemo(
    () =>
      clientInsights(
        clients.filter((c) => !isWalkInClient(c.id)),
        sales,
      ),
    [clients, sales],
  );

  const counts = useMemo(
    () => ({
      todos: insights.length,
      PDV: insights.filter((i) => i.client.channel === "PDV").length,
      Público: insights.filter((i) => i.client.channel === "Público").length,
    }),
    [insights],
  );

  // Para hoy: quién te debe y quién ya tardó en comprarte (no los que dejaron de comprar hace meses).
  const alerts = useAlertPrefs();
  const [showHidden, setShowHidden] = useState(false);
  const { today, hidden } = useMemo(() => {
    const all = insights
      .filter((i) => i.state === "debt" || i.state === "late")
      .sort(sortByUrgency);
    return {
      today: all.filter((i) => alertVisibility(i, alerts.prefs) === "show").slice(0, 4),
      hidden: all.filter((i) => alertVisibility(i, alerts.prefs) !== "show"),
    };
  }, [insights, alerts.prefs]);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = insights.filter(
      (i) =>
        (tab === "todos" || i.client.channel === tab) &&
        (!term || i.client.name.toLowerCase().includes(term)),
    );
    if (sort === "urgente") list.sort(sortByUrgency);
    else if (sort === "mes") list.sort((a, b) => b.monthTotal - a.monthTotal || b.total - a.total);
    else list.sort((a, b) => a.client.name.localeCompare(b.client.name, "es"));
    return list;
  }, [insights, q, tab, sort]);

  if (loadError) return <DataLoadError message={loadError} />;
  if (isLoading) return <DataLoadSkeleton variant="list" title="Cargando clientes" />;

  const shown = rows.slice(0, visible);
  const resetPage = () => setVisible(PAGE);

  return (
    <Page className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[30px] font-black leading-none tracking-[-0.02em] md:text-[34px]">
            Clientes
          </h1>
          <p className="mt-2 text-[15px] text-text-secondary">
            Las tiendas que te revenden y tus clientes finales.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm(true)}
          className={buttonClass({ variant: "primary", size: "md", className: "shrink-0" })}
        >
          <PlusIcon className="h-4 w-4" weight="bold" />
          <span className="hidden sm:inline">Nuevo cliente</span>
          <span className="sm:hidden">Nuevo</span>
        </button>
      </div>

      {(today.length > 0 || hidden.length > 0) && (
        <section aria-label="Para hoy" className="border-t-2 border-text-primary pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[12px] font-bold uppercase tracking-[0.08em]">
              Para hoy · {today.length}
            </p>
            {hidden.length > 0 && (
              <button
                type="button"
                onClick={() => setShowHidden((v) => !v)}
                className="h-9 text-[13px] font-bold text-accent-text hover:underline"
              >
                {showHidden
                  ? "Esconder ocultos"
                  : `Ver ${hidden.length} ${hidden.length === 1 ? "oculto" : "ocultos"}`}
              </button>
            )}
          </div>
          {today.length === 0 && !showHidden && (
            <p className="mt-2 text-[14px] text-text-muted">Nada pendiente por ahora.</p>
          )}
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {today.map((i) => (
              <TodayCard
                key={i.client.id}
                insight={i}
                onCobrar={setSaleToCobrar}
                onDismiss={() => alerts.dismiss(i)}
                onMute={() => alerts.mute(i.client.id)}
              />
            ))}
            {showHidden &&
              hidden.map((i) => (
                <HiddenCard
                  key={i.client.id}
                  insight={i}
                  muted={alertVisibility(i, alerts.prefs) === "muted"}
                  onRestore={() => alerts.restore(i.client.id)}
                />
              ))}
          </div>
        </section>
      )}

      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div
          role="tablist"
          aria-label="Tipo de cliente"
          className="inline-flex w-full overflow-hidden rounded-md border border-border md:w-auto"
        >
          {(
            [
              ["todos", "Todos"],
              ["PDV", "Tiendas"],
              ["Público", "Clientes finales"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => {
                setTab(key);
                resetPage();
              }}
              className={clsx(
                "h-11 flex-1 whitespace-nowrap px-3 text-[14px] font-semibold transition md:flex-none md:px-4",
                tab === key
                  ? "bg-text-primary text-primary-foreground"
                  : "bg-surface hover:bg-surface-2",
              )}
            >
              {label}{" "}
              <span className={tab === key ? "opacity-70" : "text-text-muted"}>{counts[key]}</span>
            </button>
          ))}
        </div>
        <label className="flex h-11 flex-1 items-center gap-2 rounded-md border border-border bg-surface px-3 focus-within:border-text-primary">
          <MagnifyingGlassIcon className="h-4 w-4 text-text-muted" aria-hidden />
          <span className="sr-only">Buscar cliente</span>
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              resetPage();
            }}
            placeholder="Busca un cliente"
            className="h-full w-full bg-transparent text-[14px] outline-none"
          />
        </label>
        <label className="flex h-11 items-center gap-2 rounded-md border border-border bg-surface px-3 text-[14px] font-semibold">
          <span className="text-text-secondary">Ordenar:</span>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            className="h-full bg-transparent font-semibold outline-none"
          >
            <option value="urgente">Lo más urgente</option>
            <option value="mes">Lo que más te compra este mes</option>
            <option value="nombre">Nombre</option>
          </select>
        </label>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-lg bg-surface-2 px-4 py-6 text-[15px] text-text-muted">
          {q ? `No encontramos a “${q}”.` : "Todavía no tienes clientes aquí."}
        </p>
      ) : (
        <div>
          <div className={clsx(ROW, "border-b border-border pb-2")}>
            <span className={HEAD}>Cliente</span>
            <span className={clsx(HEAD, "hidden md:block")}>Última venta</span>
            <span className={clsx(HEAD, "hidden md:block")}>Compra cada</span>
            <span className={clsx(HEAD, "hidden text-right md:block")}>Este mes</span>
            <span className={clsx(HEAD, "hidden text-right md:block")}>Te regresa</span>
            <span className={clsx(HEAD, "text-right")}>
              <span className="md:hidden">Este mes</span>
              <span className="hidden md:inline">Te debe</span>
            </span>
            <span />
          </div>
          <ul>
            {shown.map((i) => (
              <li key={i.client.id}>
                <ClientRow insight={i} />
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[13px] text-text-muted">
            <p>
              Ves {shown.length} de {rows.length}
              <span className="hidden md:inline">
                {" "}
                · En naranja oscuro: te regresan {HIGH_RETURN_PCT} % o más de lo que les dejas.
              </span>
            </p>
            {rows.length > visible && (
              <button
                type="button"
                onClick={() => setVisible((v) => v + PAGE)}
                className={buttonClass({ variant: "secondary", size: "md" })}
              >
                Ver {Math.min(PAGE, rows.length - visible)} más
              </button>
            )}
          </div>
        </div>
      )}

      <AddClientSheet
        open={showAddForm}
        onClose={() => setShowAddForm(false)}
        onSave={addClient}
        onCreated={() => {}}
      />
      <CobrarSheet sale={saleToCobrar} onClose={() => setSaleToCobrar(null)} />
    </Page>
  );
}

function alertTitle(i: ClientInsight) {
  return i.state === "debt"
    ? `${i.client.name} te debe ${formatMXN(i.debt)}`
    : `${i.client.name} lleva ${i.daysSince} días sin comprarte`;
}

function TodayCard({
  insight: i,
  onCobrar,
  onDismiss,
  onMute,
}: {
  insight: ClientInsight;
  onCobrar: (sale: Sale) => void;
  onDismiss: () => void;
  onMute: () => void;
}) {
  const isDebt = i.state === "debt";
  const notes = i.debtSales.length;
  const [asking, setAsking] = useState(false);

  if (asking) {
    return (
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface px-4 py-3.5">
        <p className="text-[15px] font-bold">¿Ocultar el aviso de {i.client.name}?</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onDismiss}
            className={buttonClass({ variant: "primary", size: "md" })}
          >
            {isDebt ? "Ocultar hasta que cambie" : "Ocultar hasta su próxima venta"}
          </button>
          <button
            type="button"
            onClick={onMute}
            className={buttonClass({ variant: "secondary", size: "md" })}
          >
            No avisarme de este cliente
          </button>
          <button
            type="button"
            onClick={() => setAsking(false)}
            className={buttonClass({ variant: "ghost", size: "md" })}
          >
            Cancelar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 rounded-lg bg-warning-bg py-3.5 pl-4 pr-2">
      <div className="min-w-0 flex-1">
        <p className="text-[16px] font-bold leading-snug">{alertTitle(i)}</p>
        <p className="mt-0.5 text-[14px] text-text-secondary">
          {isDebt
            ? `${notes} ${notes === 1 ? "nota" : "notas"} por cobrar, desde ${lastSaleLabel(i.debtSales[0].createdAt).toLowerCase()}`
            : `Suele comprarte cada ${i.every} días.`}
        </p>
      </div>
      {isDebt ? (
        <button
          type="button"
          onClick={() => onCobrar(i.debtSales[0])}
          className={buttonClass({
            variant: "secondary",
            size: "md",
            className: "shrink-0 border-text-primary",
          })}
        >
          Cobrar
        </button>
      ) : (
        <Link
          to="/clientes/$clientId"
          params={{ clientId: i.client.id }}
          className={buttonClass({
            variant: "secondary",
            size: "md",
            className: "shrink-0 border-text-primary",
          })}
        >
          Ver
        </Link>
      )}
      <button
        type="button"
        onClick={() => setAsking(true)}
        aria-label={`Ocultar aviso de ${i.client.name}`}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-md text-text-secondary transition hover:bg-black/5 hover:text-text-primary"
      >
        <XIcon className="h-4 w-4" weight="bold" />
      </button>
    </div>
  );
}

function HiddenCard({
  insight: i,
  muted,
  onRestore,
}: {
  insight: ClientInsight;
  muted: boolean;
  onRestore: () => void;
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-dashed border-border px-4 py-3.5">
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold text-text-secondary">{alertTitle(i)}</p>
        <p className="mt-0.5 text-[13px] text-text-muted">
          {muted ? "No te avisamos de este cliente" : "Oculto hasta que cambie algo"}
        </p>
      </div>
      <button
        type="button"
        onClick={onRestore}
        className={buttonClass({ variant: "secondary", size: "md", className: "shrink-0" })}
      >
        Volver a avisarme
      </button>
    </div>
  );
}

function ClientRow({ insight: i }: { insight: ClientInsight }) {
  const late = i.state === "late" || i.state === "gone";
  const highReturn = i.returnPct >= HIGH_RETURN_PCT && i.soldPieces > 0;
  const last = i.lastAt ? lastSaleLabel(i.lastAt) : "Sin ventas";
  const type = i.client.channel === "PDV" ? "Tienda" : "Cliente final";
  return (
    <Link
      to="/clientes/$clientId"
      params={{ clientId: i.client.id }}
      className={clsx(
        ROW,
        "group border-b border-border-soft py-3 tabular-nums transition hover:bg-surface-2",
      )}
    >
      <span className="min-w-0">
        <span className="block truncate text-[15px] font-bold">{i.client.name}</span>
        <span className="hidden text-[13px] text-text-muted md:block">{type}</span>
        <span
          className={clsx(
            "block truncate text-[13px] md:hidden",
            late ? "font-semibold text-warning" : "text-text-muted",
          )}
        >
          {i.state === "debt" ? `Te debe ${formatMXN(i.debt)} · ` : ""}
          {last}
          {i.every && i.state !== "gone" ? ` · ${everyLabel(i).toLowerCase()}` : ""}
        </span>
      </span>
      <span
        className={clsx(
          "hidden text-[14px] md:block",
          late ? "font-bold text-warning" : "text-text-secondary",
        )}
      >
        {last}
      </span>
      <span className="hidden text-[14px] text-text-secondary md:block">{everyLabel(i)}</span>
      <span className="hidden text-right text-[15px] font-bold md:block">
        {formatMXN(i.monthTotal)}
      </span>
      <span
        className={clsx(
          "hidden text-right text-[14px] md:block",
          highReturn ? "font-bold text-warning" : "text-text-secondary",
        )}
      >
        {i.soldPieces > 0 && (i.returnedPieces > 0 || i.client.channel === "PDV")
          ? `${i.returnPct} %`
          : "—"}
      </span>
      <span className="text-right text-[15px] font-extrabold">
        <span className="md:hidden">{formatMXN(i.monthTotal)}</span>
        <span
          className={clsx(
            "hidden md:inline",
            i.debt > 0 ? "text-warning" : "font-normal text-text-muted",
          )}
        >
          {i.debt > 0 ? formatMXN(i.debt) : "—"}
        </span>
      </span>
      <CaretRightIcon
        aria-hidden
        className="h-4 w-4 text-text-muted transition group-hover:translate-x-0.5 group-hover:text-text-primary"
      />
    </Link>
  );
}
