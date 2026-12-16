import assert from "node:assert/strict";
import test from "node:test";
import { computeSettlement } from "../src/lib/sale-settlement.ts";

const sale = {
  payment: "Consignación" as const,
  items: [
    { productId: "pita", productName: "Pan pita", qty: 3, unitPrice: 55, cost: 20 },
    { productId: "integral", productName: "Pan pita integral", qty: 1, returnQty: 1, unitPrice: 62, cost: 24 },
  ],
};

test("sin ajustes cobra la nota completa", () => {
  const r = computeSettlement(sale, {}, "restock");
  assert.equal(r.total, 3 * 55 + 62);
  assert.equal(r.unsoldPieces, 0);
  assert.deepEqual(r.restock, {});
});

test("dejó 3 y vendió 2: cobra 2 y regresa 1 al inventario", () => {
  const r = computeSettlement(sale, { pita: 2 }, "restock");
  assert.equal(r.total, 2 * 55 + 62);
  assert.equal(r.cost, 2 * 20 + 24);
  assert.equal(r.profit, r.total - r.cost);
  assert.deepEqual(r.restock, { pita: 1 });
  assert.equal(r.items[0].returnQty, 0);
});

test("lo no vendido como merma suma a los cambios y no al inventario", () => {
  const r = computeSettlement(sale, { pita: 2, integral: 0 }, "merma");
  assert.equal(r.items[0].returnQty, 1);
  assert.equal(r.items[1].returnQty, 2);
  assert.deepEqual(r.restock, {});
  assert.equal(r.soldPieces, 2);
});

test("no permite cobrar más de lo que se dejó", () => {
  const r = computeSettlement(sale, { pita: 9 }, "restock");
  assert.equal(r.items[0].qty, 3);
});
