import { test } from "node:test";
import assert from "node:assert/strict";
import { clientInsights, everyLabel, isLate, sortByUrgency } from "../src/lib/client-insights.ts";
import type { Client, Sale } from "../src/lib/artisan-data.ts";

const now = new Date(2026, 11, 17, 15);
const client = (id: string, channel: Client["channel"] = "PDV"): Client => ({
  id,
  name: id,
  channel,
});
const sale = (clientId: string, day: Date, total = 100, extra: Partial<Sale> = {}): Sale =>
  ({
    id: `${clientId}-${day.toISOString()}`,
    clientId,
    clientName: clientId,
    channel: "PDV",
    items: [{ productId: "p", productName: "Pan", qty: 4, unitPrice: 25, cost: 10, returnQty: 1 }],
    total,
    cost: 40,
    profit: 60,
    payment: "Efectivo",
    status: "Entregado",
    createdAt: day.toISOString(),
    ...extra,
  }) as Sale;
const d = (m: number, day: number) => new Date(2026, m, day, 10);

test("frecuencia, días sin comprar y ya tardó", () => {
  const sales = [
    sale("cafe", d(10, 22)),
    sale("cafe", d(10, 25)),
    sale("cafe", d(10, 28)),
    sale("cafe", d(11, 1)),
  ];
  const [i] = clientInsights([client("cafe")], sales, now);
  assert.equal(i.every, 3);
  assert.equal(i.daysSince, 16);
  assert.equal(i.state, "late");
  assert.equal(everyLabel(i), "Cada 3 días");
  assert.equal(i.returnPct, 25);
});

test("deuda gana a todo y se ordena primero", () => {
  const sales = [
    sale("a", d(11, 16)),
    sale("a", d(11, 14)),
    sale("a", d(11, 12)),
    sale("b", d(11, 17), 110, { status: "Pendiente", payment: "Pendiente" }),
    sale("viejo", d(6, 17)),
  ];
  const list = clientInsights(
    [client("a"), client("b"), client("viejo"), client("nuevo")],
    sales,
    now,
  ).sort(sortByUrgency);
  assert.deepEqual(
    list.map((i) => [i.client.id, i.state]),
    [
      ["b", "debt"],
      ["a", "ok"],
      ["viejo", "gone"],
      ["nuevo", "new"],
    ],
  );
  assert.equal(list[0].debt, 110);
});

test("regla de ya tardó", () => {
  assert.equal(isLate(5, 2), false); // 2 días normal: tarda si pasan más de 5
  assert.equal(isLate(6, 2), true);
  assert.equal(isLate(14, 7), false);
  assert.equal(isLate(15, 7), true);
});

test("avisos ocultos vuelven cuando cambia la situación", async () => {
  const { alertKey, alertVisibility, parseAlertPrefs } =
    await import("../src/lib/client-insights.ts");
  const sales = [
    sale("cafe", d(10, 22)),
    sale("cafe", d(10, 25)),
    sale("cafe", d(10, 28)),
    sale("cafe", d(11, 1)),
  ];
  const [i] = clientInsights([client("cafe")], sales, now);
  const prefs = parseAlertPrefs(JSON.stringify({ dismissed: { cafe: alertKey(i) }, muted: [] }));
  assert.equal(alertVisibility(i, prefs), "dismissed");
  // Nueva venta: la situación cambia y el aviso (si vuelve a tardar) sale otra vez.
  const [j] = clientInsights([client("cafe")], [...sales, sale("cafe", d(11, 3))], now);
  assert.equal(alertVisibility(j, prefs), "show");
  assert.equal(alertVisibility(i, parseAlertPrefs({ dismissed: {}, muted: ["cafe"] })), "muted");
  assert.deepEqual(parseAlertPrefs("no es json"), { dismissed: {}, muted: [], off: {} });
  assert.equal(alertVisibility(i, parseAlertPrefs({ off: { late: true } })), "off");
});
