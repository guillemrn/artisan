import { createFileRoute } from "@tanstack/react-router";
import { Page } from "@/components/ui/page";
import { PageHeader } from "@/components/ui/page-header";
import { usePlanGate } from "@/components/plans/PlanGate";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { clsx } from "clsx";
import {
  CalculatorIcon,
  CaretRightIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  SpinnerGapIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useArtisan } from "@/lib/artisan-store";
import { formatMXN, tracksStock, type Product } from "@/lib/artisan-data";
import { DataLoadError, DataLoadSkeleton } from "@/components/artisan/DataLoadState";
import { ProductCreationFlow } from "@/components/products/ProductCreationFlow";
import { CostCalculator } from "@/components/products/CostCalculator";
import type { ProductCosting } from "@/lib/product-costing";
import { Modal } from "@/components/ui/modal";
import { buttonClass } from "@/components/ui/button-styles";

export const Route = createFileRoute("/productos")({
  head: () => ({ meta: [{ title: "Productos — Grofit" }] }),
  component: Productos,
});

type Stats = { units: number; collected: number; monthUnits: number };
type Sort = "mes" | "deja" | "nombre";

const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

function Productos() {
  const { products, sales, addProduct, inventoryEnabled, isLoading, loadError, canAdd } =
    useArtisan();
  const gate = usePlanGate();
  const [q, setQ] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // /productos?editar=<id> abre la hoja (desde la búsqueda o la vieja página de producto).
  useEffect(() => {
    try {
      const id = new URLSearchParams(window.location.search).get("editar");
      if (id) setEditingId(id);
    } catch {
      // sin URL: no pasa nada
    }
  }, []);

  const [sort, setSort] = useState<Sort>("mes");
  const stats = useMemo(() => {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const map = new Map<string, Stats>();
    for (const sale of sales) {
      const thisMonth = sale.createdAt >= monthStart;
      for (const item of sale.items) {
        const row = map.get(item.productId) ?? { units: 0, collected: 0, monthUnits: 0 };
        row.units += item.qty;
        if (thisMonth) row.monthUnits += item.qty;
        if (sale.payment !== "Cortesía") row.collected += item.qty * item.unitPrice;
        map.set(item.productId, row);
      }
    }
    return map;
  }, [sales]);

  const missingCost = products.filter((p) => p.needsCost).length;
  const editing = products.find((p) => p.id === editingId) ?? null;
  const perUnit = (p: Product) => (p.needsCost ? null : p.publicPrice - p.cost);

  const summary = useMemo(() => {
    let top: Product | null = null;
    let best: Product | null = null;
    let idle = 0;
    for (const p of products) {
      const m = stats.get(p.id)?.monthUnits ?? 0;
      if (m > 0 && (!top || m > (stats.get(top.id)?.monthUnits ?? 0))) top = p;
      if (m === 0) idle += 1;
      const u = perUnit(p);
      if (u !== null && (!best || u > (perUnit(best) ?? 0))) best = p;
    }
    return { top, best, idle };
  }, [products, stats]);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = products.filter((p) => p.name.toLowerCase().includes(term));
    const m = (p: Product) => stats.get(p.id)?.monthUnits ?? 0;
    if (sort === "mes")
      list.sort(
        (a, b) => m(b) - m(a) || (stats.get(b.id)?.units ?? 0) - (stats.get(a.id)?.units ?? 0),
      );
    else if (sort === "deja") list.sort((a, b) => (perUnit(b) ?? -1) - (perUnit(a) ?? -1));
    else list.sort((a, b) => a.name.localeCompare(b.name, "es"));
    return list;
  }, [products, stats, q, sort]);
  const showStock = inventoryEnabled && products.some((p) => tracksStock(p));

  if (loadError) return <DataLoadError message={loadError} />;
  if (isLoading) return <DataLoadSkeleton variant="list" title="Cargando productos" />;

  const month = MONTHS[new Date().getMonth()];
  const ROW = clsx(
    "grid items-center gap-3 grid-cols-[minmax(0,1fr)_auto_16px] md:gap-4",
    showStock
      ? "md:grid-cols-[minmax(0,2fr)_100px_150px_120px_110px_90px_16px]"
      : "md:grid-cols-[minmax(0,2fr)_100px_150px_120px_110px_16px]",
  );
  const HEAD = "text-[11px] font-bold uppercase tracking-[0.08em] text-text-muted";

  return (
    <Page className="space-y-6">
      <PageHeader
        title="Productos"
        subtitle="Lo que vendes, cuánto te deja cada pieza y qué se mueve."
        actions={
          <button
            type="button"
            onClick={() => (canAdd.product ? setShowAddForm(true) : gate.open("products"))}
            className={buttonClass({ variant: "primary", size: "md", className: "shrink-0" })}
          >
            <PlusIcon weight="bold" className="h-4 w-4" />
            <span className="hidden sm:inline">Nuevo producto</span>
            <span className="sm:hidden">Nuevo</span>
          </button>
        }
      />

      {products.length === 0 ? (
        <div className="border-t-2 border-text-primary pt-5">
          <p className="text-[16px] font-bold">Todavía no tienes productos</p>
          <p className="mt-1 max-w-[480px] text-[14px] text-text-secondary">
            Cuando registres una venta y escribas lo que vendiste, se guarda aquí. Si prefieres
            armar tu catálogo antes, usa “Nuevo producto”.
          </p>
        </div>
      ) : (
        <>
          <section
            aria-label="Resumen de productos"
            className="grid grid-cols-2 border-y border-border border-t-text-primary [border-top-width:2px] lg:grid-cols-4"
          >
            <SummaryCell label="Productos" value={String(products.length)}>
              {missingCost > 0 ? (
                <span className="font-semibold text-warning">{missingCost} sin costo</span>
              ) : (
                "Todos con costo"
              )}
            </SummaryCell>
            <SummaryCell
              label={`Lo que más vendes en ${month}`}
              value={summary.top?.name ?? "—"}
              small
              className="border-l border-border"
            >
              {summary.top
                ? `${stats.get(summary.top.id)?.monthUnits ?? 0} piezas`
                : "Sin ventas este mes"}
            </SummaryCell>
            <SummaryCell
              label="Te deja más por pieza"
              value={summary.best?.name ?? "—"}
              small
              className="border-t border-border pl-0 lg:border-l lg:border-t-0 lg:pl-5"
            >
              {summary.best ? `${formatMXN(perUnit(summary.best) ?? 0)} c/u` : "Agrega costos"}
            </SummaryCell>
            <SummaryCell
              label={`Sin venderse en ${month}`}
              value={String(summary.idle)}
              className="border-l border-t border-border lg:border-t-0"
            >
              {summary.idle === 1 ? "producto" : "productos"}
            </SummaryCell>
          </section>

          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <label className="flex h-11 flex-1 items-center gap-2 rounded-md border border-border bg-surface px-3 focus-within:border-text-primary">
              <MagnifyingGlassIcon className="h-4 w-4 text-text-muted" aria-hidden />
              <span className="sr-only">Buscar producto</span>
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Busca un producto"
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
                <option value="mes">Lo más vendido este mes</option>
                <option value="deja">Lo que más te deja</option>
                <option value="nombre">Nombre</option>
              </select>
            </label>
          </div>

          {rows.length === 0 ? (
            <p className="rounded-lg bg-surface-2 px-4 py-6 text-[15px] text-text-muted">
              No encontramos “{q}”.
            </p>
          ) : (
            <div>
              <div className={clsx(ROW, "border-b border-border pb-2")}>
                <span className={HEAD}>Producto</span>
                <span className={clsx(HEAD, "hidden text-right md:block")}>Precio</span>
                <span className={clsx(HEAD, "hidden text-right md:block")}>Te deja c/u</span>
                <span className={clsx(HEAD, "hidden text-right md:block")}>Este mes</span>
                <span className={clsx(HEAD, "hidden text-right md:block")}>En total</span>
                {showStock && (
                  <span className={clsx(HEAD, "hidden text-right md:block")}>Quedan</span>
                )}
                <span className={clsx(HEAD, "text-right md:hidden")}>Este mes</span>
                <span />
              </div>
              <ul>
                {rows.map((p) => {
                  const st = stats.get(p.id);
                  const u = perUnit(p);
                  const margin =
                    u !== null && p.publicPrice > 0 ? Math.round((u / p.publicPrice) * 100) : null;
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => setEditingId(p.id)}
                        className={clsx(
                          ROW,
                          "group w-full border-b border-border-soft py-3 text-left tabular-nums transition hover:bg-surface-2 md:py-4",
                        )}
                      >
                        <span className="min-w-0">
                          <span className="flex items-center gap-2">
                            <span className="truncate text-[15px] font-bold">{p.name}</span>
                            {p.needsCost && (
                              <span className="shrink-0 rounded-sm bg-warning-bg px-2 py-0.5 text-[12px] font-semibold text-warning">
                                Falta el costo
                              </span>
                            )}
                          </span>
                          <span className="block truncate text-[13px] text-text-muted md:hidden">
                            {formatMXN(p.publicPrice)}
                            {u !== null && ` · te deja ${formatMXN(u)} c/u`}
                            {` · ${st?.units ?? 0} en total`}
                          </span>
                        </span>
                        <span className="hidden text-right text-[14px] text-text-secondary md:block">
                          {formatMXN(p.publicPrice)}
                        </span>
                        <span className="hidden text-right text-[15px] font-bold md:block">
                          {u === null ? (
                            <span className="font-normal text-text-muted">—</span>
                          ) : (
                            <>
                              {formatMXN(u)}{" "}
                              <span className="text-[13px] font-normal text-text-muted">
                                {margin}%
                              </span>
                            </>
                          )}
                        </span>
                        <span className="hidden text-right text-[15px] font-bold md:block">
                          {st?.monthUnits ? (
                            st.monthUnits
                          ) : (
                            <span className="font-normal text-text-muted">0</span>
                          )}
                        </span>
                        <span className="hidden text-right text-[14px] text-text-secondary md:block">
                          {st?.units ?? 0}
                        </span>
                        {showStock && (
                          <span className="hidden text-right text-[14px] text-text-secondary md:block">
                            {tracksStock(p) ? p.stock : "—"}
                          </span>
                        )}
                        <span className="text-right text-[15px] font-bold md:hidden">
                          {st?.monthUnits ?? 0}
                        </span>
                        <CaretRightIcon
                          weight="bold"
                          className="h-4 w-4 text-text-muted transition group-hover:translate-x-0.5 group-hover:text-text-primary"
                          aria-hidden
                        />
                      </button>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-4 text-[13px] text-text-muted">
                “Te deja” es tu precio al público menos lo que te cuesta hacerlo. Toca un producto
                para cambiar precio o costo.
              </p>
            </div>
          )}
        </>
      )}

      {editing && (
        <ProductSheet
          key={editing.id}
          product={editing}
          stats={stats.get(editing.id)}
          onClose={() => setEditingId(null)}
        />
      )}

      {showAddForm && (
        <ProductCreationFlow onClose={() => setShowAddForm(false)} onCreate={addProduct} />
      )}
      <div className="h-20 md:h-4" />
    </Page>
  );
}

function SummaryCell({
  label,
  value,
  small,
  className,
  children,
}: {
  label: string;
  value: string;
  small?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={clsx("min-w-0 px-4 py-4 first:pl-0 lg:px-5", className)}>
      <p className="text-[13px] text-text-secondary">{label}</p>
      <p
        className={clsx(
          "mt-0.5 truncate font-display font-black leading-tight tracking-[-0.02em] tabular-nums",
          small ? "text-[20px] md:text-[22px]" : "text-[26px] md:text-[30px]",
        )}
        title={value}
      >
        {value}
      </p>
      <p className="mt-0.5 text-[13px] text-text-muted">{children}</p>
    </div>
  );
}

function parseMoney(value: string): number | null {
  if (!value.trim()) return null;
  const n = Number(value.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : NaN;
}

/** Hoja para editar un producto: reemplaza la página propia de cada producto. */
function ProductSheet({
  product,
  stats,
  onClose,
}: {
  product: Product;
  stats?: Stats;
  onClose: () => void;
}) {
  const { updateProduct, deleteProduct, inventoryEnabled, canAdd } = useArtisan();
  const gate = usePlanGate();
  const [costing, setCosting] = useState<ProductCosting | undefined>(product.costing);
  const [calcOpen, setCalcOpen] = useState(false);
  const [name, setName] = useState(product.name);
  const [publicPrice, setPublicPrice] = useState(String(product.publicPrice));
  const [distributorPrice, setDistributorPrice] = useState(
    product.distributorPrice === product.publicPrice ? "" : String(product.distributorPrice),
  );
  const [cost, setCost] = useState(product.needsCost ? "" : String(product.cost));
  const [stock, setStock] = useState(String(product.stock));
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const showStock = inventoryEnabled && tracksStock(product);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const pub = parseMoney(publicPrice);
    const dist = parseMoney(distributorPrice);
    const c = parseMoney(cost);
    const st = Number(stock);
    if (!name.trim()) return setError("El producto necesita un nombre.");
    if (pub === null || Number.isNaN(pub)) return setError("Escribe el precio al público.");
    if (Number.isNaN(dist) || Number.isNaN(c))
      return setError("Los precios y el costo deben ser números.");
    if (showStock && (!Number.isFinite(st) || st < 0))
      return setError("Las existencias deben ser un número.");
    setSaving(true);
    setError(null);
    try {
      await updateProduct({
        ...product,
        name: name.trim(),
        publicPrice: pub,
        distributorPrice: dist ?? pub,
        cost: c ?? 0,
        needsCost: c === null,
        costing,
        stock: showStock ? Math.floor(st) : product.stock,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron guardar los cambios.");
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!confirmDelete) return setConfirmDelete(true);
    setSaving(true);
    try {
      await deleteProduct(product.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo borrar el producto.");
      setSaving(false);
    }
  };

  const fieldClass =
    "h-12 w-full rounded-md border border-border bg-surface px-3 text-[16px] tabular-nums outline-none focus:border-text-primary focus:ring-3 focus:ring-cta/25";
  const money = (
    id: string,
    label: string,
    value: string,
    set: (v: string) => void,
    placeholder: string,
  ) => (
    <label htmlFor={id} className="block space-y-1.5">
      <span className="text-[13px] font-bold">{label}</span>
      <span className="relative block">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted">
          $
        </span>
        <input
          id={id}
          inputMode="decimal"
          value={value}
          onChange={(e) => set(e.target.value)}
          placeholder={placeholder}
          className={`${fieldClass} pl-7`}
        />
      </span>
    </label>
  );

  return (
    <Modal
      open
      onClose={onClose}
      title={product.name}
      description={
        stats?.units
          ? `${stats.units} vendidos · ${formatMXN(stats.collected)} cobrados`
          : "Sin ventas todavía"
      }
      dismissible={!saving}
      footer={
        <>
          <button
            type="button"
            onClick={remove}
            disabled={saving}
            className="h-11 rounded-md px-4 text-[14px] font-semibold text-danger hover:bg-danger-bg sm:mr-auto"
          >
            {confirmDelete ? "Toca otra vez para borrarlo" : "Borrar producto"}
          </button>
          <button
            type="submit"
            form="product-sheet-form"
            disabled={saving}
            className={buttonClass({ variant: "primary", size: "md" })}
          >
            {saving ? <SpinnerGapIcon weight="bold" className="h-5 w-5 animate-spin" /> : null}
            {saving ? "Guardando…" : "Guardar cambios"}
          </button>
        </>
      }
    >
      <form id="product-sheet-form" onSubmit={save}>
        <div className="space-y-4">
          <label htmlFor="sheet-name" className="block space-y-1.5">
            <span className="text-[13px] font-bold">Nombre</span>
            <input
              id="sheet-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={fieldClass}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            {money("sheet-public", "Precio público", publicPrice, setPublicPrice, "0")}
            {money(
              "sheet-dist",
              "Precio mayoreo",
              distributorPrice,
              setDistributorPrice,
              "Igual al público",
            )}
          </div>
          <div>
            {money(
              "sheet-cost",
              "Costo c/u",
              cost,
              (v) => {
                setCost(v);
                // Si escribe el costo a mano, deja de usar la receta.
                if (costing && parseMoney(v) !== costing.productCost) setCosting(undefined);
              },
              "¿Cuánto te cuesta?",
            )}
            <button
              type="button"
              onClick={() => (costing || canAdd.recipe ? setCalcOpen(true) : gate.open("recipe"))}
              className="mt-2 inline-flex min-h-11 items-center gap-2 text-[14px] font-bold text-accent-text hover:underline"
            >
              <CalculatorIcon className="h-4 w-4" weight="bold" />
              {costing ? "Ver cómo se calculó" : "Calcúlalo conmigo"}
              {!costing && !canAdd.recipe && (
                <span className="rounded-sm bg-text-primary px-1.5 py-0.5 text-[10px] font-extrabold tracking-[0.04em] text-surface">
                  PRO
                </span>
              )}
            </button>
            {product.needsCost && (
              <p className="mt-1.5 text-[12px] text-warning">
                Sin costo, sus ventas no cuentan para “cuánto te dejó”.
              </p>
            )}
          </div>
          {showStock && (
            <label htmlFor="sheet-stock" className="block space-y-1.5">
              <span className="text-[13px] font-bold">Existencias</span>
              <input
                id="sheet-stock"
                inputMode="numeric"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className={fieldClass}
              />
            </label>
          )}
        </div>

        {error && (
          <p role="alert" className="mt-3 text-[13px] font-semibold text-danger">
            {error}
          </p>
        )}
      </form>
      {calcOpen && (
        <CostCalculator
          productName={name || product.name}
          initial={costing}
          publicPrice={parseMoney(publicPrice) || null}
          pdvPrice={parseMoney(distributorPrice) || parseMoney(publicPrice) || null}
          onClose={() => setCalcOpen(false)}
          onUse={(c) => {
            setCosting(c);
            setCost(String(c.productCost));
            setCalcOpen(false);
          }}
        />
      )}
    </Modal>
  );
}
