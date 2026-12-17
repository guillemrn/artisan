import { test } from "node:test";
import assert from "node:assert/strict";
import { lastSaleLabel, latestSaleDate } from "../src/lib/sale-display.ts";

const now = new Date(2026, 11, 17, 15);
test("etiqueta de última venta", () => {
  assert.equal(lastSaleLabel(null, now), "Sin ventas");
  assert.equal(lastSaleLabel(new Date(2026, 11, 17, 8).toISOString(), now), "Hoy");
  assert.equal(lastSaleLabel(new Date(2026, 11, 16, 23).toISOString(), now), "Ayer");
  assert.equal(lastSaleLabel(new Date(2026, 11, 12).toISOString(), now), "Hace 5 días");
  assert.equal(lastSaleLabel(new Date(2026, 10, 26).toISOString(), now), "Hace 21 días");
  assert.equal(lastSaleLabel(new Date(2026, 9, 16).toISOString(), now), "16 oct");
  assert.equal(lastSaleLabel(new Date(2025, 9, 16).toISOString(), now), "16 oct 2025");
});
test("fecha más reciente", () => {
  assert.equal(latestSaleDate([]), null);
  assert.equal(
    latestSaleDate([
      { createdAt: "2026-12-01T10:00:00.000Z" },
      { createdAt: "2026-12-16T10:00:00.000Z" },
    ]),
    "2026-12-16T10:00:00.000Z",
  );
});
