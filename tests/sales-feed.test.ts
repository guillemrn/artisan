import assert from "node:assert/strict";
import test from "node:test";
import { dayLabel, groupByDay, isInPeriod, summarize } from "../src/lib/sales-feed.ts";

const now = new Date(2026, 11, 16, 18, 0); // miércoles 16 dic 2026
const at = (d: number, h = 9) => new Date(2026, 11, d, h, 0).toISOString();
const sale = (id: string, clientId: string, day: number, total: number, extra = {}) => ({
  id,
  clientId,
  clientName: clientId,
  channel: "PDV" as const,
  items: [{ productId: "pita", productName: "Pan pita", qty: 2, unitPrice: total / 2, cost: 20 }],
  total,
  cost: 40,
  profit: total - 40,
  payment: "Efectivo" as const,
  status: "Entregado" as const,
  createdAt: at(day),
  ...extra,
});

test("nombra hoy y ayer, y el resto por día de la semana", () => {
  assert.match(dayLabel(new Date(at(16)), now), /^Hoy, miércoles 16 dic/);
  assert.match(dayLabel(new Date(at(15)), now), /^Ayer, martes 15 dic/);
  assert.match(dayLabel(new Date(at(14)), now), /^Lunes 14 dic/);
});

test("agrupa por día con totales y junta el mostrador", () => {
  const days = groupByDay(
    [
      sale("a", "rodeo", 16, 110),
      sale("b", "publico-general", 16, 69),
      sale("c", "publico-general", 16, 144),
      sale("d", "gaby", 14, 80),
    ],
    now,
  );
  assert.equal(days.length, 2);
  assert.equal(days[0].total, 323);
  assert.equal(days[0].count, 3);
  assert.equal(days[0].sales.length, 1);
  assert.equal(days[0].walkIn?.sales.length, 2);
  assert.equal(days[0].walkIn?.total, 213);
  assert.equal(days[1].walkIn, null);
});

test("una sola venta de mostrador no se agrupa", () => {
  const [day] = groupByDay([sale("b", "publico-general", 16, 69)], now);
  assert.equal(day.walkIn, null);
  assert.equal(day.sales.length, 1);
});

test("el mes incluye desde el día 1", () => {
  assert.equal(isInPeriod(at(1), "Mes", null, now), true);
  assert.equal(isInPeriod(new Date(2026, 10, 30).toISOString(), "Mes", null, now), false);
  assert.equal(isInPeriod(at(15), "Hoy", null, now), false);
});

test("resumen: clientes sin mostrador, piezas regresadas y cortesías en cero", () => {
  const s = summarize([
    sale("a", "rodeo", 16, 110),
    sale("b", "publico-general", 16, 69),
    sale("c", "gaby", 16, 100, {
      payment: "Cortesía",
      items: [{ productId: "pita", productName: "Pan pita", qty: 1, returnQty: 2, unitPrice: 55, cost: 20 }],
    }),
  ]);
  assert.equal(s.total, 179);
  assert.equal(s.clients, 2);
  assert.equal(s.returned, 2);
  assert.equal(s.salesWithChanges, 1);
});
