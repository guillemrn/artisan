import assert from "node:assert/strict";
import test from "node:test";
import {
  breakdown,
  fitUseUnit,
  fromCosting,
  num,
  recipeProblems,
  toCosting,
  usesLabor,
  withHourlyRate,
  type RecipeDraft,
} from "../src/lib/recipe.ts";

// La receta real del pan pita (x3): rinde 30 pitas, paquetes de 6.
const pita = (): RecipeDraft => ({
  batchYield: "30",
  perPackage: "6",
  ingredients: [
    { id: "a", name: "Harina", buyQty: "1", buyUnit: "kg", buyPrice: "18.20", useQty: "1,350", useUnit: "g" },
    { id: "b", name: "Aceite de oliva", buyQty: "2", buyUnit: "l", buyPrice: "296", useQty: "81", useUnit: "ml" },
    { id: "c", name: "Levadura Tradipan", buyQty: "55", buyUnit: "g", buyPrice: "31.20", useQty: "21", useUnit: "g" },
    { id: "d", name: "Miel natural", buyQty: "1", buyUnit: "kg", buyPrice: "150", useQty: "27", useUnit: "g" },
    { id: "e", name: "Sal", buyQty: "1", buyUnit: "kg", buyPrice: "21", useQty: "21", useUnit: "g" },
    { id: "f", name: "Agua", buyQty: "20", buyUnit: "l", buyPrice: "30", useQty: "750", useUnit: "ml" },
  ],
  packaging: [
    { id: "g", name: "Bolsa", buyQty: "100", buyPrice: "100", perPackage: "1" },
    { id: "h", name: "Hilo", buyQty: "100", buyPrice: "19", perPackage: "1" },
    { id: "i", name: "Etiqueta", buyQty: "300", buyPrice: "375", perPackage: "1" },
  ],
  overhead: "30",
  labor: { on: false, hours: "" },
});

test("num entiende miles, decimales y signo de pesos", () => {
  assert.equal(num("1,350"), 1350);
  assert.equal(num("1,5"), 1.5);
  assert.equal(num("$18.20"), 18.2);
  assert.equal(num(""), null);
  assert.equal(num("abc"), null);
});

test("la receta real del pan pita cuesta $19.26 por paquete", () => {
  const b = breakdown(pita(), null);
  assert.equal(b.packages, 5);
  assert.equal(b.total, 19.26);
  assert.equal(Math.round(b.ingredients * 100) / 100, 10.82);
  assert.equal(Math.round(b.packaging * 100) / 100, 2.44);
  assert.equal(b.overhead, 6);
  const saved = toCosting(pita(), null);
  assert.equal(saved.productCost, 19.26);
});

test("tu tiempo se suma por tanda: 1.5 h a $75 = $22.50 por paquete", () => {
  const d = pita();
  d.labor = { on: true, hours: "1.5" };
  assert.equal(breakdown(d, 75).total, 41.76);
  const saved = toCosting(d, 75);
  assert.equal(saved.productCost, 41.76);
  assert.ok(usesLabor(saved));
  // Si sube tu hora, la receta guardada se recalcula sola.
  assert.equal(withHourlyRate(saved, 100).productCost, 49.26);
});

test("guardar y volver a abrir conserva la receta", () => {
  const d = pita();
  d.labor = { on: true, hours: "1.5" };
  const back = fromCosting(toCosting(d, 75));
  assert.equal(back.batchYield, "30");
  assert.equal(back.perPackage, "6");
  assert.equal(back.ingredients.length, 6);
  assert.equal(back.packaging.length, 3);
  assert.equal(back.packaging[0].perPackage, "1");
  assert.equal(back.overhead, "30");
  assert.deepEqual(back.labor, { on: true, hours: "1.5" });
  assert.equal(breakdown(back, 75).total, 41.76);
});

test("avisa lo que falta y las unidades que no coinciden", () => {
  const d = pita();
  d.ingredients[0].useUnit = "ml";
  d.labor = { on: true, hours: "2" };
  const p = recipeProblems(d, null);
  assert.ok(p.some((m) => m.includes("Harina") && m.includes("no coinciden")));
  assert.ok(p.includes("Dinos cuánto vale tu hora."));
  assert.throws(() => toCosting(d, null));
  assert.equal(fitUseUnit("kg", "ml"), "g");
  assert.equal(fitUseUnit("l", "ml"), "ml");
});

test("lee recetas de la calculadora anterior", () => {
  const old = {
    yieldQuantity: 60,
    unitsPerProduct: 4,
    batchCost: 0,
    unitCost: 0,
    productCost: 0,
    items: [
      { id: "1", name: "Harina", category: "ingredient" as const, mode: "proportional" as const, purchaseCost: 28, purchaseQuantity: 1, purchaseUnit: "kg" as const, usageQuantity: 2.5, usageUnit: "kg" as const },
      { id: "2", name: "Gas", category: "production" as const, mode: "fixed" as const, purchaseCost: 35 },
    ],
  };
  const d = fromCosting(old);
  assert.equal(d.ingredients[0].name, "Harina");
  assert.equal(d.overhead, "35");
  assert.equal(d.labor.on, false);
});
