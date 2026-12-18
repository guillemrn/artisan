import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useMemo, useState, type ReactNode } from "react";
import { clsx } from "clsx";
import { CaretRightIcon, CaretUpIcon, MinusIcon, PlusIcon, XIcon } from "@phosphor-icons/react";
import { Modal } from "@/components/ui/modal";
import { buttonClass } from "@/components/ui/button-styles";
import { formatMXN, formatMXNc } from "@/lib/artisan-data";
import {
  COSTING_UNIT_LABELS,
  compatibleUnits,
  type CostingUnit,
  type ProductCosting,
} from "@/lib/product-costing";
import {
  breakdown,
  emptyRecipe,
  fitUseUnit,
  fromCosting,
  ingredientCost,
  newIngredient,
  newPackaging,
  num,
  packagingCost,
  recipeProblems,
  toCosting,
  type IngredientDraft,
  type PackagingDraft,
  type RecipeDraft,
} from "@/lib/recipe";
import { useHourlyRate } from "@/lib/use-hourly-rate";
import { useMediaQuery } from "@/lib/use-media-query";
import { HourlyRateSheet } from "./HourlyRate";

type Props = {
  productName: string;
  initial?: ProductCosting;
  publicPrice?: number | null;
  pdvPrice?: number | null;
  onClose: () => void;
  onUse: (costing: ProductCosting) => void;
};

const UNITS: CostingUnit[] = ["g", "kg", "ml", "l", "piece"];
const COLORS = {
  ingredients: "bg-text-primary",
  packaging: "bg-text-secondary",
  overhead: "bg-[#b9bfc8]",
  labor: "bg-warning",
};
const PARTS: { key: keyof typeof COLORS; label: string }[] = [
  { key: "ingredients", label: "Ingredientes" },
  { key: "packaging", label: "Empaque" },
  { key: "overhead", label: "Gas y luz" },
  { key: "labor", label: "Tu tiempo" },
];

const input =
  "h-11 min-w-0 rounded-md border border-border bg-surface px-3 text-[16px] tabular-nums outline-none focus:border-text-primary focus:ring-3 focus:ring-cta/25 md:h-10 md:text-[15px]";
const sectionTitle = "flex items-baseline justify-between gap-3 text-[16px] font-extrabold";
const rule = "border-t-2 border-text-primary";

const unitLabel = (u: CostingUnit) => COSTING_UNIT_LABELS[u];
const pct = (part: number, total: number) => (total > 0 ? Math.round((part / total) * 100) : 0);

/**
 * La calculadora de costo: una tanda, sus ingredientes, el empaque de cada
 * paquete, gas y luz, y tu tiempo. Pantalla completa en celular; diálogo ancho en escritorio.
 */
export function CostCalculator({
  productName,
  initial,
  publicPrice,
  pdvPrice,
  onClose,
  onUse,
}: Props) {
  const desktop = useMediaQuery("(min-width: 768px)");
  const { rate } = useHourlyRate();
  const [d, setD] = useState<RecipeDraft>(() => (initial ? fromCosting(initial) : emptyRecipe()));
  const [editing, setEditing] = useState<{ type: "ing" | "pack"; id: string } | null>(null);
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [askRate, setAskRate] = useState(false);
  const [tried, setTried] = useState(false);

  const b = useMemo(() => breakdown(d, rate), [d, rate]);
  const problems = useMemo(() => recipeProblems(d, rate), [d, rate]);
  const ingTotal = d.ingredients.reduce((s, i) => s + (ingredientCost(i) ?? 0), 0);
  const packTotal = d.packaging.reduce((s, k) => s + (packagingCost(k) ?? 0), 0);

  const set = (patch: Partial<RecipeDraft>) => setD((cur) => ({ ...cur, ...patch }));
  const setIng = (id: string, patch: Partial<IngredientDraft>) =>
    setD((cur) => ({
      ...cur,
      ingredients: cur.ingredients.map((i) => {
        if (i.id !== id) return i;
        const next = { ...i, ...patch };
        if (patch.buyUnit) next.useUnit = fitUseUnit(patch.buyUnit, next.useUnit);
        return next;
      }),
    }));
  const setPack = (id: string, patch: Partial<PackagingDraft>) =>
    setD((cur) => ({
      ...cur,
      packaging: cur.packaging.map((k) => (k.id === id ? { ...k, ...patch } : k)),
    }));
  const removeIng = (id: string) =>
    setD((cur) => ({ ...cur, ingredients: cur.ingredients.filter((i) => i.id !== id) }));
  const removePack = (id: string) =>
    setD((cur) => ({ ...cur, packaging: cur.packaging.filter((k) => k.id !== id) }));
  const addIng = () => {
    const i = newIngredient();
    setD((cur) => ({ ...cur, ingredients: [...cur.ingredients, i] }));
    if (!desktop) setEditing({ type: "ing", id: i.id });
  };
  const addPack = () => {
    const k = newPackaging();
    setD((cur) => ({ ...cur, packaging: [...cur.packaging, k] }));
    if (!desktop) setEditing({ type: "pack", id: k.id });
  };
  const toggleLabor = () => {
    const on = !d.labor.on;
    set({ labor: { ...d.labor, on } });
    if (on && !rate) setAskRate(true);
  };
  const step = (key: "batchYield" | "perPackage", delta: number) => {
    const n = Math.max(1, (num(d[key]) ?? 0) + delta);
    set({ [key]: String(n) });
  };

  const use = () => {
    setTried(true);
    try {
      onUse(toCosting(d, rate));
    } catch {
      // Los problemas se muestran arriba del botón.
    }
  };

  const keep = (price?: number | null) =>
    price && price > 0 && b.total > 0
      ? { amount: price - b.total, pct: pct(price - b.total, price) }
      : null;
  const pub = keep(publicPrice);
  const pdv = keep(pdvPrice);
  const packages = b.packages;
  const packagesLabel = packages
    ? `${Number.isInteger(packages) ? packages : packages.toFixed(1)} ${packages === 1 ? "paquete" : "paquetes"}`
    : "—";

  const editingIng =
    editing?.type === "ing" ? d.ingredients.find((i) => i.id === editing.id) : null;
  const editingPack =
    editing?.type === "pack" ? d.packaging.find((k) => k.id === editing.id) : null;

  return (
    <DialogPrimitive.Root open onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="modal-overlay fixed inset-0 z-50 bg-text-primary/50" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className={clsx(
            "modal-content fixed inset-0 z-50 flex flex-col bg-surface text-text-primary outline-none",
            "md:inset-x-auto md:inset-y-6 md:left-1/2 md:w-[min(920px,calc(100vw-48px))] md:-translate-x-1/2 md:rounded-lg md:border-2 md:border-text-primary",
          )}
        >
          {/* Encabezado */}
          <div className="flex items-center gap-2 border-b border-border-soft px-2 py-1.5 pt-[calc(0.375rem+env(safe-area-inset-top))] md:px-6 md:py-4">
            <DialogPrimitive.Close
              aria-label="Cerrar"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-md text-text-secondary hover:bg-surface-2 md:order-2 md:ml-auto"
            >
              <XIcon className="h-5 w-5" weight="bold" />
            </DialogPrimitive.Close>
            <div className="min-w-0">
              <p className="truncate text-[12px] text-text-muted md:text-[13px]">{productName}</p>
              <DialogPrimitive.Title className="font-display text-[18px] font-black leading-tight md:text-[22px]">
                Calcula tu costo
              </DialogPrimitive.Title>
            </div>
          </div>

          {/* Contenido */}
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 md:px-6">
            <div className="space-y-7">
              {/* Tanda */}
              <section className="space-y-3">
                <h3 className={sectionTitle}>Tu tanda</h3>
                <div className="grid gap-3 md:grid-cols-2 md:gap-6">
                  <Stepper
                    label="Una tanda rinde"
                    unit="piezas"
                    value={d.batchYield}
                    onChange={(v) => set({ batchYield: v })}
                    onStep={(n) => step("batchYield", n)}
                  />
                  <Stepper
                    label="Cada paquete lleva"
                    unit="piezas"
                    value={d.perPackage}
                    onChange={(v) => set({ perPackage: v })}
                    onStep={(n) => step("perPackage", n)}
                  />
                </div>
                <p className="rounded-lg bg-surface-2 px-4 py-3 text-[15px]">
                  Te salen <strong>{packagesLabel}</strong> por tanda
                </p>
              </section>

              {/* Ingredientes */}
              <section>
                <h3 className={clsx(sectionTitle, "mb-1.5")}>
                  <span>Ingredientes de la tanda</span>
                  <span className="text-[15px] font-semibold text-text-secondary tabular-nums">
                    {formatMXNc(ingTotal)}
                  </span>
                </h3>
                <div className={rule}>
                  {desktop ? (
                    <>
                      <div className="grid grid-cols-[minmax(0,1fr)_268px_160px_84px_36px] gap-3 border-b border-border-soft py-2 text-[11px] font-bold uppercase tracking-[0.08em] text-text-muted">
                        <span>Ingrediente</span>
                        <span>Lo compras así</span>
                        <span>En la tanda usas</span>
                        <span className="text-right">Cuesta</span>
                        <span />
                      </div>
                      {d.ingredients.map((i, idx) => (
                        <IngredientRowDesktop
                          key={i.id}
                          item={i}
                          first={idx === 0}
                          onChange={(p) => setIng(i.id, p)}
                          onRemove={() => removeIng(i.id)}
                        />
                      ))}
                    </>
                  ) : (
                    d.ingredients.map((i) => (
                      <ListRow
                        key={i.id}
                        title={i.name || "Ingrediente sin nombre"}
                        muted={!i.name}
                        sub={ingredientSummary(i)}
                        value={ingredientCost(i)}
                        onClick={() => setEditing({ type: "ing", id: i.id })}
                      />
                    ))
                  )}
                </div>
                <AddButton onClick={addIng}>Ingrediente</AddButton>
              </section>

              <div className="grid gap-7 md:grid-cols-2 md:gap-8">
                {/* Empaque */}
                <section>
                  <h3 className={clsx(sectionTitle, "mb-1.5")}>
                    <span>Empaque de cada paquete</span>
                    <span className="text-[15px] font-semibold text-text-secondary tabular-nums">
                      {formatMXNc(packTotal)}
                    </span>
                  </h3>
                  <div className={rule}>
                    {d.packaging.length === 0 && (
                      <p className="border-b border-border-soft py-3 text-[14px] text-text-muted">
                        Bolsa, etiqueta, frasco… lo que lleva cada paquete.
                      </p>
                    )}
                    {d.packaging.map((k) =>
                      desktop ? (
                        <PackagingRowDesktop
                          key={k.id}
                          item={k}
                          onChange={(p) => setPack(k.id, p)}
                          onRemove={() => removePack(k.id)}
                        />
                      ) : (
                        <ListRow
                          key={k.id}
                          title={k.name || "Empaque sin nombre"}
                          muted={!k.name}
                          sub={packagingSummary(k)}
                          value={packagingCost(k)}
                          onClick={() => setEditing({ type: "pack", id: k.id })}
                        />
                      ),
                    )}
                  </div>
                  <AddButton onClick={addPack}>Empaque</AddButton>
                </section>

                {/* Gas, luz y tiempo */}
                <section>
                  <h3 className={clsx(sectionTitle, "mb-1.5")}>Gas, luz y tu tiempo</h3>
                  <div className={rule}>
                    <label className="flex min-h-16 items-center justify-between gap-3 border-b border-border-soft py-2">
                      <span>
                        <span className="block text-[16px] font-bold md:text-[15px]">
                          Gas y luz
                        </span>
                        <span className="text-[13px] text-text-muted">
                          Lo que calculas por tanda
                        </span>
                      </span>
                      <Money
                        value={d.overhead}
                        onChange={(v) => set({ overhead: v })}
                        placeholder="30"
                        className="w-28"
                        label="Gas y luz por tanda"
                      />
                    </label>
                    <div className="space-y-3 border-b border-border-soft py-3">
                      <div className="flex items-center justify-between gap-3">
                        <span>
                          <span className="block text-[16px] font-bold md:text-[15px]">
                            Incluir mi tiempo
                          </span>
                          <span className="text-[13px] text-text-muted">
                            {d.labor.on
                              ? rate && num(d.labor.hours)
                                ? `${num(d.labor.hours)} h × ${formatMXN(rate)} = ${formatMXNc(num(d.labor.hours)! * rate)} por tanda`
                                : "Escribe cuántas horas te lleva una tanda"
                              : "Tu trabajo no se está contando"}
                          </span>
                        </span>
                        <Switch
                          checked={d.labor.on}
                          onChange={toggleLabor}
                          label="Incluir mi tiempo"
                        />
                      </div>
                      {d.labor.on && (
                        <>
                          <label className="flex items-center justify-between gap-3">
                            <span className="text-[15px]">Horas por tanda</span>
                            <input
                              inputMode="decimal"
                              value={d.labor.hours}
                              onChange={(e) => set({ labor: { on: true, hours: e.target.value } })}
                              placeholder="1.5"
                              className={clsx(input, "w-24 text-right")}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => setAskRate(true)}
                            className="flex min-h-12 w-full items-center justify-between gap-3 rounded-lg bg-surface-2 px-4 text-left text-[15px]"
                          >
                            <span>
                              {rate ? (
                                <>
                                  Tu hora vale{" "}
                                  <strong className="tabular-nums">{formatMXN(rate)}</strong>
                                </>
                              ) : (
                                "Dinos cuánto vale tu hora"
                              )}
                            </span>
                            <span className="inline-flex items-center gap-1 font-bold text-accent-text">
                              {rate ? "Cambiar" : "Calcularla"}
                              <CaretRightIcon className="h-4 w-4" weight="bold" />
                            </span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </section>
              </div>

              {/* Lo que te deja (celular; en escritorio va en el pie) */}
              {!desktop && (pub || pdv) && (
                <section className="space-y-2.5">
                  <h3 className={sectionTitle}>Lo que te deja cada venta</h3>
                  <div className="grid grid-cols-2 gap-2.5">
                    {pub && <Keep label={`Público · ${formatMXN(publicPrice!)}`} {...pub} />}
                    {pdv && <Keep label={`Punto de venta · ${formatMXN(pdvPrice!)}`} {...pdv} />}
                  </div>
                </section>
              )}
            </div>
          </div>

          {/* Pie fijo: costo, desglose y botón */}
          <div className="border-t-2 border-text-primary bg-surface px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:px-6 md:pt-4 md:pb-5">
            {tried && problems.length > 0 && (
              <p role="alert" className="mb-2.5 text-[14px] font-semibold text-danger">
                {problems[0]}
              </p>
            )}
            {desktop ? (
              <div className="flex flex-col gap-4">
                <div className="grid grid-cols-[1.35fr_1fr_1fr] items-start gap-6">
                  <div className="space-y-2">
                    <p className="flex items-baseline justify-between gap-3">
                      <span className="text-[14px] text-text-secondary">
                        Cada paquete te cuesta
                      </span>
                      <strong className="font-display text-[32px] font-black tabular-nums tracking-[-0.02em]">
                        {formatMXNc(b.total)}
                      </strong>
                    </p>
                    <Bar b={b} />
                    <Legend b={b} />
                  </div>
                  <KeepInline
                    label={`Público · lo vendes en ${publicPrice ? formatMXN(publicPrice) : "—"}`}
                    k={pub}
                    hasPrice={Boolean(publicPrice)}
                  />
                  <KeepInline
                    label={`Punto de venta · ${pdvPrice ? formatMXN(pdvPrice) : "—"}`}
                    k={pdv}
                    hasPrice={Boolean(pdvPrice)}
                  />
                </div>
                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={onClose}
                    className={buttonClass({ variant: "secondary" })}
                  >
                    Cancelar
                  </button>
                  <button type="button" onClick={use} className={buttonClass({ variant: "cta" })}>
                    Usar {formatMXNc(b.total)}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => setShowBreakdown(true)}
                  aria-label="Ver cómo se forma tu costo"
                  className="block w-full space-y-2 text-left"
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-[14px] text-text-secondary">Cada paquete te cuesta</span>
                    <span className="inline-flex items-center gap-1.5">
                      <strong className="font-display text-[28px] font-black tabular-nums tracking-[-0.02em]">
                        {formatMXNc(b.total)}
                      </strong>
                      <CaretUpIcon className="h-4 w-4 text-text-secondary" weight="bold" />
                    </span>
                  </span>
                  <Bar b={b} thin />
                </button>
                <button
                  type="button"
                  onClick={use}
                  className={buttonClass({ variant: "cta", size: "lg", block: true })}
                >
                  Usar {formatMXNc(b.total)}
                </button>
              </div>
            )}
          </div>

          {/* Hojas del celular */}
          {editingIng && (
            <IngredientSheet
              item={editingIng}
              onChange={(p) => setIng(editingIng.id, p)}
              onRemove={() => {
                removeIng(editingIng.id);
                setEditing(null);
              }}
              onClose={() => setEditing(null)}
            />
          )}
          {editingPack && (
            <PackagingSheet
              item={editingPack}
              onChange={(p) => setPack(editingPack.id, p)}
              onRemove={() => {
                removePack(editingPack.id);
                setEditing(null);
              }}
              onClose={() => setEditing(null)}
            />
          )}
          <BreakdownSheet
            open={showBreakdown}
            onClose={() => setShowBreakdown(false)}
            b={b}
            perPackage={d.perPackage}
            laborOn={d.labor.on}
          />
          <HourlyRateSheet open={askRate} onClose={() => setAskRate(false)} />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/* ---------- Piezas ---------- */

function ingredientSummary(i: IngredientDraft) {
  if (!i.buyQty && !i.useQty) return "Toca para escribir cuánto compras y cuánto usas";
  const price = num(i.buyPrice);
  return `${i.buyQty || "?"} ${unitLabel(i.buyUnit)} a ${price != null ? formatMXNc(price) : "?"} · usas ${i.useQty || "?"} ${unitLabel(i.useUnit)}`;
}

function packagingSummary(k: PackagingDraft) {
  if (!k.buyQty && !k.buyPrice) return "Toca para escribir cuántas compras y cuánto pagas";
  const price = num(k.buyPrice);
  return `${k.buyQty || "?"} pzas a ${price != null ? formatMXNc(price) : "?"} · ${k.perPackage || "?"} por paquete`;
}

function Stepper({
  label,
  unit,
  value,
  onChange,
  onStep,
}: {
  label: string;
  unit: string;
  value: string;
  onChange: (v: string) => void;
  onStep: (delta: number) => void;
}) {
  const btn =
    "grid h-11 w-11 shrink-0 place-items-center rounded-md border border-border bg-surface hover:border-text-primary";
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[15px]">
        {label} <span className="text-text-muted">({unit})</span>
      </span>
      <span className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onStep(-1)}
          aria-label={`Menos · ${label}`}
          className={btn}
        >
          <MinusIcon className="h-4 w-4" weight="bold" />
        </button>
        <input
          inputMode="numeric"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={label}
          placeholder="0"
          className="h-11 w-16 rounded-md border border-border bg-surface text-center text-[17px] font-bold tabular-nums outline-none focus:border-text-primary"
        />
        <button
          type="button"
          onClick={() => onStep(1)}
          aria-label={`Más · ${label}`}
          className={btn}
        >
          <PlusIcon className="h-4 w-4" weight="bold" />
        </button>
      </span>
    </div>
  );
}

function Money({
  value,
  onChange,
  placeholder,
  className,
  label,
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  label: string;
  autoFocus?: boolean;
}) {
  return (
    <span className={clsx("relative block", className)}>
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted">
        $
      </span>
      <input
        autoFocus={autoFocus}
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className={clsx(input, "w-full pl-7")}
      />
    </span>
  );
}

function UnitSelect({
  value,
  options,
  onChange,
  label,
}: {
  value: CostingUnit;
  options: CostingUnit[];
  onChange: (u: CostingUnit) => void;
  label: string;
}) {
  return (
    <select
      value={value}
      aria-label={label}
      onChange={(e) => onChange(e.target.value as CostingUnit)}
      className={clsx(input, "w-[72px] shrink-0 cursor-pointer px-2")}
    >
      {options.map((u) => (
        <option key={u} value={u}>
          {unitLabel(u)}
        </option>
      ))}
    </select>
  );
}

function IngredientRowDesktop({
  item,
  first,
  onChange,
  onRemove,
}: {
  item: IngredientDraft;
  first: boolean;
  onChange: (p: Partial<IngredientDraft>) => void;
  onRemove: () => void;
}) {
  const cost = ingredientCost(item);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_268px_160px_84px_36px] items-center gap-3 border-b border-border-soft py-2">
      <input
        value={item.name}
        onChange={(e) => onChange({ name: e.target.value })}
        placeholder={first ? "Harina" : "Nombre"}
        aria-label="Ingrediente"
        className={clsx(input, "w-full font-bold")}
      />
      <span className="flex items-center gap-1.5">
        <input
          inputMode="decimal"
          value={item.buyQty}
          onChange={(e) => onChange({ buyQty: e.target.value })}
          placeholder="1"
          aria-label="Cantidad que compras"
          className={clsx(input, "w-14 shrink-0")}
        />
        <UnitSelect
          value={item.buyUnit}
          options={UNITS}
          onChange={(u) => onChange({ buyUnit: u })}
          label="Unidad de compra"
        />
        <span className="text-text-muted">a</span>
        <Money
          value={item.buyPrice}
          onChange={(v) => onChange({ buyPrice: v })}
          placeholder={first ? "18.20" : "0"}
          label="Precio"
          className="w-28 shrink-0"
        />
      </span>
      <span className="flex items-center gap-1.5">
        <input
          inputMode="decimal"
          value={item.useQty}
          onChange={(e) => onChange({ useQty: e.target.value })}
          placeholder={first ? "1350" : "0"}
          aria-label="Cantidad que usas"
          className={clsx(input, "w-20")}
        />
        <UnitSelect
          value={item.useUnit}
          options={compatibleUnits(item.buyUnit)}
          onChange={(u) => onChange({ useUnit: u })}
          label="Unidad de uso"
        />
      </span>
      <span className="text-right text-[15px] font-bold tabular-nums">
        {cost == null ? "—" : formatMXNc(cost)}
      </span>
      <RemoveButton onClick={onRemove} label={`Quitar ${item.name || "ingrediente"}`} />
    </div>
  );
}

function PackagingRowDesktop({
  item,
  onChange,
  onRemove,
}: {
  item: PackagingDraft;
  onChange: (p: Partial<PackagingDraft>) => void;
  onRemove: () => void;
}) {
  const cost = packagingCost(item);
  return (
    <div className="space-y-2 border-b border-border-soft py-2.5">
      <div className="flex items-center gap-2">
        <input
          value={item.name}
          onChange={(e) => onChange({ name: e.target.value })}
          placeholder="Bolsa"
          aria-label="Empaque"
          className={clsx(input, "flex-1 font-bold")}
        />
        <span className="w-16 text-right text-[15px] font-bold tabular-nums">
          {cost == null ? "—" : formatMXNc(cost)}
        </span>
        <RemoveButton onClick={onRemove} label={`Quitar ${item.name || "empaque"}`} />
      </div>
      <div className="flex items-center gap-1.5 text-[14px] text-text-secondary">
        <input
          inputMode="numeric"
          value={item.buyQty}
          onChange={(e) => onChange({ buyQty: e.target.value })}
          placeholder="100"
          aria-label="Piezas que compras"
          className={clsx(input, "w-16")}
        />
        <span>pzas a</span>
        <Money
          value={item.buyPrice}
          onChange={(v) => onChange({ buyPrice: v })}
          placeholder="100"
          label="Precio"
          className="w-24"
        />
        <span>·</span>
        <input
          inputMode="decimal"
          value={item.perPackage}
          onChange={(e) => onChange({ perPackage: e.target.value })}
          aria-label="Piezas por paquete"
          className={clsx(input, "w-12 text-center")}
        />
        <span>por paquete</span>
      </div>
    </div>
  );
}

function ListRow({
  title,
  sub,
  value,
  muted,
  onClick,
}: {
  title: string;
  sub: string;
  value: number | null;
  muted?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-16 w-full items-center gap-2.5 border-b border-border-soft py-2 text-left"
    >
      <span className="min-w-0 flex-1">
        <span className={clsx("block truncate text-[16px] font-bold", muted && "text-text-muted")}>
          {title}
        </span>
        <span className="block truncate text-[13px] text-text-muted">{sub}</span>
      </span>
      <strong className="text-[16px] tabular-nums">
        {value == null ? "—" : formatMXNc(value)}
      </strong>
      <CaretRightIcon className="h-4 w-4 shrink-0 text-text-muted" weight="bold" />
    </button>
  );
}

function AddButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-2.5 flex h-12 w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-[#b9bfc8] text-[15px] font-bold hover:border-text-primary md:h-10 md:w-auto md:px-4 md:text-[14px]"
    >
      <PlusIcon className="h-4 w-4" weight="bold" /> {children}
    </button>
  );
}

function RemoveButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="grid h-9 w-9 place-items-center rounded-md text-text-muted hover:bg-danger-bg hover:text-danger"
    >
      <XIcon className="h-4 w-4" weight="bold" />
    </button>
  );
}

function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={clsx(
        "relative h-8 w-[52px] shrink-0 rounded-full transition-colors md:h-7 md:w-12",
        checked ? "bg-text-primary" : "bg-border",
      )}
    >
      <span
        className={clsx(
          "absolute top-1 h-6 w-6 rounded-full bg-surface transition-[left] md:h-5 md:w-5",
          checked ? "left-[24px]" : "left-1",
        )}
      />
    </button>
  );
}

function Bar({ b, thin }: { b: ReturnType<typeof breakdown>; thin?: boolean }) {
  const parts = PARTS.filter((p) => b[p.key] > 0);
  return (
    <span
      className={clsx(
        "flex gap-0.5 overflow-hidden rounded-full bg-surface-2",
        thin ? "h-1.5" : "h-2",
      )}
    >
      {parts.map((p) => (
        <span key={p.key} className={COLORS[p.key]} style={{ flex: b[p.key] }} />
      ))}
    </span>
  );
}

function Legend({ b }: { b: ReturnType<typeof breakdown> }) {
  return (
    <span className="flex flex-wrap gap-x-3.5 gap-y-1 text-[12px] text-text-secondary">
      {PARTS.filter((p) => b[p.key] > 0).map((p) => (
        <span key={p.key} className="inline-flex items-center gap-1.5">
          <span className={clsx("h-2 w-2 rounded-[2px]", COLORS[p.key])} />
          {p.label}{" "}
          <strong className="text-text-primary tabular-nums">{formatMXNc(b[p.key])}</strong>
        </span>
      ))}
    </span>
  );
}

function Keep({ label, amount, pct: p }: { label: string; amount: number; pct: number }) {
  return (
    <div className="rounded-lg border border-border-soft px-3.5 py-3">
      <p className="text-[13px] text-text-muted">{label}</p>
      <p
        className={clsx(
          "mt-0.5 text-[20px] font-extrabold tabular-nums",
          amount < 0 ? "text-danger" : "text-success",
        )}
      >
        {formatMXNc(amount)}
      </p>
      <p className="text-[13px] text-text-secondary">
        {amount < 0 ? "Pierdes en cada venta" : `${p}% de ganancia`}
      </p>
    </div>
  );
}

function KeepInline({
  label,
  k,
  hasPrice,
}: {
  label: string;
  k: { amount: number; pct: number } | null;
  hasPrice: boolean;
}) {
  return (
    <div className="border-l border-border-soft pl-5">
      <p className="text-[13px] text-text-muted">{label}</p>
      {k ? (
        <>
          <p
            className={clsx(
              "mt-0.5 text-[22px] font-extrabold tabular-nums",
              k.amount < 0 ? "text-danger" : "text-success",
            )}
          >
            {k.amount < 0 ? `Pierdes ${formatMXNc(-k.amount)}` : `Te deja ${formatMXNc(k.amount)}`}
          </p>
          {k.amount >= 0 && <p className="text-[13px] text-text-secondary">{k.pct}% de ganancia</p>}
        </>
      ) : (
        <p className="mt-1 text-[14px] text-text-muted">
          {hasPrice ? "Escribe tu receta para verlo." : "Pon su precio para ver cuánto te deja."}
        </p>
      )}
    </div>
  );
}

function Chips({
  value,
  options,
  onChange,
  label,
}: {
  value: CostingUnit;
  options: CostingUnit[];
  onChange: (u: CostingUnit) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((u) => {
        const on = u === value;
        return (
          <button
            key={u}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(u)}
            className={clsx(
              "h-11 min-w-[52px] rounded-full border px-3.5 text-[15px] font-bold",
              on ? "border-text-primary bg-text-primary text-surface" : "border-border bg-surface",
            )}
          >
            {unitLabel(u)}
          </button>
        );
      })}
    </div>
  );
}

function IngredientSheet({
  item,
  onChange,
  onRemove,
  onClose,
}: {
  item: IngredientDraft;
  onChange: (p: Partial<IngredientDraft>) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const cost = ingredientCost(item);
  const buyUnits = UNITS.includes(item.buyUnit) ? UNITS : [...UNITS, item.buyUnit];
  return (
    <Modal
      open
      onClose={onClose}
      title="Ingrediente"
      footer={
        <div className="flex w-full gap-2">
          <button
            type="button"
            onClick={onRemove}
            className="h-13 px-4 text-[16px] font-bold text-danger"
          >
            Quitar
          </button>
          <button
            type="button"
            onClick={onClose}
            className={buttonClass({ variant: "cta", size: "lg", className: "flex-1" })}
          >
            Listo
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        <label className="block space-y-1.5">
          <span className="text-[14px] font-bold">Nombre</span>
          <input
            autoFocus={!item.name}
            value={item.name}
            onChange={(e) => onChange({ name: e.target.value })}
            placeholder="Harina"
            className={clsx(input, "h-12 w-full")}
          />
        </label>
        <fieldset className="space-y-2">
          <legend className="mb-2 text-[14px] font-bold">¿Cómo lo compras?</legend>
          <div className="grid grid-cols-[96px_auto_minmax(0,1fr)] items-center gap-2">
            <input
              inputMode="decimal"
              value={item.buyQty}
              onChange={(e) => onChange({ buyQty: e.target.value })}
              placeholder="1"
              aria-label="Cantidad que compras"
              className={clsx(input, "h-12 w-full")}
            />
            <span className="text-text-muted">a</span>
            <Money
              value={item.buyPrice}
              onChange={(v) => onChange({ buyPrice: v })}
              placeholder="18.20"
              label="Precio que pagas"
            />
          </div>
          <Chips
            value={item.buyUnit}
            options={buyUnits}
            onChange={(u) => onChange({ buyUnit: u })}
            label="Unidad de compra"
          />
        </fieldset>
        <fieldset className="space-y-2">
          <legend className="mb-2 text-[14px] font-bold">¿Cuánto usas en la tanda?</legend>
          <div className="flex flex-wrap items-center gap-2">
            <input
              inputMode="decimal"
              value={item.useQty}
              onChange={(e) => onChange({ useQty: e.target.value })}
              placeholder="1350"
              aria-label="Cantidad que usas"
              className={clsx(input, "h-12 w-24")}
            />
            <Chips
              value={item.useUnit}
              options={compatibleUnits(item.buyUnit).filter(
                (u) => UNITS.includes(u) || u === item.useUnit,
              )}
              onChange={(u) => onChange({ useUnit: u })}
              label="Unidad de uso"
            />
          </div>
        </fieldset>
        <p className="flex items-baseline justify-between rounded-lg bg-surface-2 px-4 py-3 text-[15px]">
          <span>En esta tanda te cuesta</span>
          <strong className="text-[20px] tabular-nums">
            {cost == null ? "—" : formatMXNc(cost)}
          </strong>
        </p>
      </div>
    </Modal>
  );
}

function PackagingSheet({
  item,
  onChange,
  onRemove,
  onClose,
}: {
  item: PackagingDraft;
  onChange: (p: Partial<PackagingDraft>) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const cost = packagingCost(item);
  return (
    <Modal
      open
      onClose={onClose}
      title="Empaque"
      footer={
        <div className="flex w-full gap-2">
          <button
            type="button"
            onClick={onRemove}
            className="h-13 px-4 text-[16px] font-bold text-danger"
          >
            Quitar
          </button>
          <button
            type="button"
            onClick={onClose}
            className={buttonClass({ variant: "cta", size: "lg", className: "flex-1" })}
          >
            Listo
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        <label className="block space-y-1.5">
          <span className="text-[14px] font-bold">Nombre</span>
          <input
            autoFocus={!item.name}
            value={item.name}
            onChange={(e) => onChange({ name: e.target.value })}
            placeholder="Bolsa"
            className={clsx(input, "h-12 w-full")}
          />
        </label>
        <fieldset>
          <legend className="mb-2 text-[14px] font-bold">¿Cómo lo compras?</legend>
          <div className="grid grid-cols-[96px_auto_minmax(0,1fr)] items-center gap-2">
            <input
              inputMode="numeric"
              value={item.buyQty}
              onChange={(e) => onChange({ buyQty: e.target.value })}
              placeholder="100"
              aria-label="Piezas que compras"
              className={clsx(input, "h-12 w-full")}
            />
            <span className="text-text-muted">pzas a</span>
            <Money
              value={item.buyPrice}
              onChange={(v) => onChange({ buyPrice: v })}
              placeholder="100"
              label="Precio que pagas"
            />
          </div>
        </fieldset>
        <label className="flex items-center justify-between gap-3">
          <span className="text-[14px] font-bold">¿Cuántas lleva cada paquete?</span>
          <input
            inputMode="decimal"
            value={item.perPackage}
            onChange={(e) => onChange({ perPackage: e.target.value })}
            className={clsx(input, "h-12 w-20 text-center")}
          />
        </label>
        <p className="flex items-baseline justify-between rounded-lg bg-surface-2 px-4 py-3 text-[15px]">
          <span>Por paquete te cuesta</span>
          <strong className="text-[20px] tabular-nums">
            {cost == null ? "—" : formatMXNc(cost)}
          </strong>
        </p>
      </div>
    </Modal>
  );
}

function BreakdownSheet({
  open,
  onClose,
  b,
  perPackage,
  laborOn,
}: {
  open: boolean;
  onClose: () => void;
  b: ReturnType<typeof breakdown>;
  perPackage: string;
  laborOn: boolean;
}) {
  const parts = PARTS.filter((p) => b[p.key] > 0);
  const top = [...parts].sort((x, y) => b[y.key] - b[x.key])[0];
  const topPct = top ? pct(b[top.key], b.total) : 0;
  const insight =
    top && topPct >= 30
      ? top.key === "labor"
        ? "Tu tiempo es una buena parte de tu costo. Si lo dejas fuera, cada venta parece dejarte más de lo que te deja."
        : top.key === "overhead"
          ? `El gas y la luz son el ${topPct}% de tu costo. Hornear más por tanda los reparte mejor.`
          : top.key === "packaging"
            ? `El empaque es el ${topPct}% de tu costo. Comprarlo por mayoreo puede bajarlo.`
            : null
      : null;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Así se forma tu costo"
      description={`Por cada paquete de ${num(perPackage) ?? "?"} piezas`}
      footer={
        <button
          type="button"
          onClick={onClose}
          className={buttonClass({ variant: "secondary", size: "lg", block: true })}
        >
          Listo
        </button>
      }
    >
      <div className="space-y-4">
        <p className="font-display text-[44px] font-black leading-none tabular-nums tracking-[-0.03em]">
          {formatMXNc(b.total)}
        </p>
        <Bar b={b} />
        <div className="border-t border-border-soft">
          {parts.map((p) => (
            <div
              key={p.key}
              className="flex min-h-12 items-center gap-2.5 border-b border-border-soft text-[16px]"
            >
              <span className={clsx("h-2.5 w-2.5 rounded-[3px]", COLORS[p.key])} />
              <span className="flex-1">{p.label}</span>
              <span className="w-11 text-right text-[14px] text-text-muted tabular-nums">
                {pct(b[p.key], b.total)}%
              </span>
              <strong className="w-20 text-right tabular-nums">{formatMXNc(b[p.key])}</strong>
            </div>
          ))}
        </div>
        {insight && (
          <p className="rounded-lg bg-warning-bg px-4 py-3 text-[15px] leading-snug">{insight}</p>
        )}
        <p className="text-[13px] text-text-muted">
          Una tanda cuesta {formatMXNc(b.batch)}
          {b.packages
            ? ` y rinde ${Number.isInteger(b.packages) ? b.packages : b.packages.toFixed(1)} paquetes`
            : ""}
          .
          {!laborOn &&
            " Tu tiempo no se está contando: actívalo en «Incluir mi tiempo» para ver tu costo real."}
        </p>
      </div>
    </Modal>
  );
}
