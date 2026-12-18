/**
 * La calculadora de costo, como la ve la persona: una tanda, sus ingredientes,
 * el empaque de cada paquete, gas y luz, y su tiempo.
 *
 * Se guarda con el mismo formato de siempre (ProductCosting) para que el
 * servidor lo pueda validar sin cambios: el empaque se guarda multiplicado por
 * los paquetes de la tanda y el tiempo como un gasto fijo de la tanda.
 */
import {
  calculateCostingItem,
  calculateProductCosting,
  compatibleUnits,
  roundCurrency,
  type CostingUnit,
  type ProductCosting,
  type ProductCostingItem,
} from "./product-costing.ts";

/** Lo que se escribe en pantalla: texto, para poder teclear "1.5" o dejarlo vacío. */
export type IngredientDraft = {
  id: string;
  name: string;
  buyQty: string;
  buyUnit: CostingUnit;
  buyPrice: string;
  useQty: string;
  useUnit: CostingUnit;
};

export type PackagingDraft = {
  id: string;
  name: string;
  /** Cuántas piezas trae lo que compras (100 bolsas). */
  buyQty: string;
  buyPrice: string;
  /** Cuántas lleva cada paquete (1 bolsa). */
  perPackage: string;
};

export type RecipeDraft = {
  /** Cuántas piezas rinde una tanda. */
  batchYield: string;
  /** Cuántas piezas lleva cada paquete que vendes. */
  perPackage: string;
  ingredients: IngredientDraft[];
  packaging: PackagingDraft[];
  /** Gas, luz y otros de la tanda, en pesos. */
  overhead: string;
  labor: { on: boolean; hours: string };
};

export type Breakdown = {
  packages: number;
  ingredients: number;
  packaging: number;
  overhead: number;
  labor: number;
  /** Costo de un paquete, redondeado a centavos. */
  total: number;
  /** Lo que cuesta la tanda completa. */
  batch: number;
};

const id = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

/** Acepta "1,350", "1350", "$18.20" o "1.5". Vacío o inválido → null. */
export function num(value: string | undefined | null): number | null {
  if (value == null) return null;
  const clean = String(value).replace(/[$\s]/g, "");
  if (!clean) return null;
  // Una coma seguida de 3 dígitos es separador de miles (1,350); si no, decimal (1,5).
  const normalized = /,\d{3}(\D|$)/.test(clean) ? clean.replace(/,/g, "") : clean.replace(",", ".");
  const n = Number(normalized);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

const str = (n: number | undefined | null) => (n == null || !Number.isFinite(n) ? "" : String(n));

export const newIngredient = (): IngredientDraft => ({
  id: id(),
  name: "",
  buyQty: "",
  buyUnit: "kg",
  buyPrice: "",
  useQty: "",
  useUnit: "g",
});

export const newPackaging = (): PackagingDraft => ({
  id: id(),
  name: "",
  buyQty: "",
  buyPrice: "",
  perPackage: "1",
});

export const emptyRecipe = (perPackage = 1): RecipeDraft => ({
  batchYield: "",
  perPackage: String(perPackage),
  ingredients: [newIngredient()],
  packaging: [],
  overhead: "",
  labor: { on: false, hours: "" },
});

/** Al cambiar la unidad de compra, la de uso pasa a una compatible (kg → g). */
export function fitUseUnit(buyUnit: CostingUnit, useUnit: CostingUnit): CostingUnit {
  const ok = compatibleUnits(buyUnit);
  if (ok.includes(useUnit)) return useUnit;
  return (
    ({ kg: "g", l: "ml", m: "cm" } as Partial<Record<CostingUnit, CostingUnit>>)[buyUnit] ?? buyUnit
  );
}

function packagesOf(d: RecipeDraft) {
  const y = num(d.batchYield) ?? 0;
  const p = num(d.perPackage) ?? 0;
  return y > 0 && p > 0 ? y / p : 0;
}

/** Costo de un ingrediente en la tanda (null si le falta algo). */
export function ingredientCost(i: IngredientDraft): number | null {
  const buyQty = num(i.buyQty);
  const buyPrice = num(i.buyPrice);
  const useQty = num(i.useQty);
  if (!buyQty || buyPrice == null || useQty == null) return null;
  try {
    return calculateCostingItem({
      id: i.id,
      name: i.name || "insumo",
      category: "ingredient",
      mode: "proportional",
      purchaseCost: buyPrice,
      purchaseQuantity: buyQty,
      purchaseUnit: i.buyUnit,
      usageQuantity: useQty,
      usageUnit: i.useUnit,
    });
  } catch {
    return null;
  }
}

/** Costo de un empaque por paquete (null si le falta algo). */
export function packagingCost(p: PackagingDraft): number | null {
  const buyQty = num(p.buyQty);
  const buyPrice = num(p.buyPrice);
  const per = num(p.perPackage);
  if (!buyQty || buyPrice == null || per == null) return null;
  return (buyPrice / buyQty) * per;
}

/** Lo que le falta a la receta para poder calcularse. Vacío = lista. */
export function recipeProblems(d: RecipeDraft, hourlyRate: number | null): string[] {
  const out: string[] = [];
  const y = num(d.batchYield);
  const p = num(d.perPackage);
  if (!y) out.push("Escribe cuántas piezas rinde una tanda.");
  if (!p) out.push("Escribe cuántas piezas lleva cada paquete.");
  if (y && p && p > y) out.push("Un paquete no puede llevar más piezas de las que rinde la tanda.");
  const filled = d.ingredients.filter((i) => i.name.trim() || i.buyQty || i.buyPrice || i.useQty);
  if (!filled.length) out.push("Agrega al menos un ingrediente.");
  for (const i of filled) {
    const label = i.name.trim() || "un ingrediente";
    if (!i.name.trim()) out.push("Ponle nombre a cada ingrediente.");
    else if (!compatibleUnits(i.buyUnit).includes(i.useUnit))
      out.push(
        `Las unidades de ${label} no coinciden: si lo compras en ${i.buyUnit}, úsalo en una unidad parecida.`,
      );
    else if (ingredientCost(i) === null)
      out.push(`Completa cuánto compras, cuánto pagas y cuánto usas de ${label}.`);
  }
  for (const k of d.packaging.filter((k) => k.name.trim() || k.buyQty || k.buyPrice)) {
    if (!k.name.trim()) out.push("Ponle nombre a cada empaque.");
    else if (packagingCost(k) === null)
      out.push(`Completa cuántas piezas compras de ${k.name} y cuánto pagas.`);
  }
  if (d.labor.on) {
    if (!num(d.labor.hours)) out.push("Escribe cuántas horas te lleva una tanda.");
    if (!hourlyRate) out.push("Dinos cuánto vale tu hora.");
  }
  return [...new Set(out)];
}

/** Desglose por paquete. Lo que falte cuenta como 0, para ir viendo el total mientras escribes. */
export function breakdown(d: RecipeDraft, hourlyRate: number | null): Breakdown {
  const packages = packagesOf(d);
  const ing = d.ingredients.reduce((s, i) => s + (ingredientCost(i) ?? 0), 0);
  const pack = d.packaging.reduce((s, k) => s + (packagingCost(k) ?? 0), 0);
  const over = num(d.overhead) ?? 0;
  const labor = d.labor.on ? (num(d.labor.hours) ?? 0) * (hourlyRate ?? 0) : 0;
  const per = (batchAmount: number) => (packages ? batchAmount / packages : 0);
  const parts = {
    ingredients: per(ing),
    packaging: packages ? pack : 0,
    overhead: per(over),
    labor: per(labor),
  };
  const raw = parts.ingredients + parts.packaging + parts.overhead + parts.labor;
  return {
    packages,
    ...parts,
    total: roundCurrency(raw),
    batch: ing + pack * packages + over + labor,
  };
}

/** Convierte la receta al formato que se guarda. Lanza un Error con el primer problema. */
export function toCosting(d: RecipeDraft, hourlyRate: number | null): ProductCosting {
  const problems = recipeProblems(d, hourlyRate);
  if (problems.length) throw new Error(problems[0]);
  const yieldQuantity = num(d.batchYield)!;
  const unitsPerProduct = num(d.perPackage)!;
  const packages = yieldQuantity / unitsPerProduct;
  const items: ProductCostingItem[] = [];

  for (const i of d.ingredients) {
    if (!i.name.trim()) continue;
    items.push({
      id: i.id,
      name: i.name.trim(),
      kind: "ingredient",
      category: "ingredient",
      mode: "proportional",
      purchaseCost: num(i.buyPrice)!,
      purchaseQuantity: num(i.buyQty)!,
      purchaseUnit: i.buyUnit,
      usageQuantity: num(i.useQty)!,
      usageUnit: i.useUnit,
    });
  }
  for (const k of d.packaging) {
    if (!k.name.trim()) continue;
    const per = num(k.perPackage)!;
    items.push({
      id: k.id,
      name: k.name.trim(),
      kind: "packaging",
      category: "packaging",
      mode: "proportional",
      purchaseCost: num(k.buyPrice)!,
      purchaseQuantity: num(k.buyQty)!,
      purchaseUnit: "piece",
      usageQuantity: per * packages,
      usageUnit: "piece",
      perPackage: per,
    });
  }
  const over = num(d.overhead);
  if (over) {
    items.push({
      id: "overhead",
      name: "Gas y luz",
      kind: "overhead",
      category: "production",
      mode: "fixed",
      purchaseCost: over,
    });
  }
  if (d.labor.on) {
    const hours = num(d.labor.hours)!;
    items.push({
      id: "labor",
      name: "Mi tiempo",
      kind: "labor",
      category: "production",
      mode: "fixed",
      purchaseCost: roundCurrency(hours * (hourlyRate ?? 0)),
      laborHours: hours,
    });
  }
  return calculateProductCosting(yieldQuantity, unitsPerProduct, items);
}

/** Lee una receta guardada (también las de la calculadora anterior). */
export function fromCosting(c: ProductCosting): RecipeDraft {
  const d: RecipeDraft = {
    batchYield: str(c.yieldQuantity),
    perPackage: str(c.unitsPerProduct),
    ingredients: [],
    packaging: [],
    overhead: "",
    labor: { on: false, hours: "" },
  };
  const packages = c.yieldQuantity / c.unitsPerProduct;
  let overhead = 0;
  for (const it of c.items) {
    const kind =
      it.kind ??
      (it.mode === "fixed" ? "overhead" : it.category === "packaging" ? "packaging" : "ingredient");
    if (kind === "labor") {
      d.labor = { on: true, hours: str(it.laborHours) };
    } else if (kind === "overhead") {
      overhead += it.purchaseCost;
    } else if (kind === "packaging" && (it.purchaseUnit ?? "piece") === "piece") {
      d.packaging.push({
        id: it.id,
        name: it.name,
        buyQty: str(it.purchaseQuantity),
        buyPrice: str(it.purchaseCost),
        perPackage: str(it.perPackage ?? roundCurrency((it.usageQuantity ?? 0) / (packages || 1))),
      });
    } else {
      d.ingredients.push({
        id: it.id,
        name: it.name,
        buyQty: str(it.purchaseQuantity),
        buyUnit: it.purchaseUnit ?? "piece",
        buyPrice: str(it.purchaseCost),
        useQty: str(it.usageQuantity),
        useUnit: it.usageUnit ?? it.purchaseUnit ?? "piece",
      });
    }
  }
  if (overhead) d.overhead = str(roundCurrency(overhead));
  if (!d.ingredients.length) d.ingredients.push(newIngredient());
  return d;
}

/** ¿Esta receta cuenta tu tiempo? */
export const usesLabor = (c: ProductCosting | undefined | null) =>
  Boolean(c?.items.some((it) => it.kind === "labor"));

/** Recalcula una receta guardada con una nueva tarifa por hora. */
export function withHourlyRate(c: ProductCosting, hourlyRate: number): ProductCosting {
  const items = c.items.map((it) =>
    it.kind === "labor"
      ? { ...it, purchaseCost: roundCurrency((it.laborHours ?? 0) * hourlyRate) }
      : it,
  );
  return calculateProductCosting(c.yieldQuantity, c.unitsPerProduct, items);
}
