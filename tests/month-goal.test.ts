import { test } from "node:test";
import assert from "node:assert/strict";
import { monthGoalProgress, parseGoal, suggestGoal } from "../src/lib/month-goal.ts";

test("faltante, días restantes y por día", () => {
  // 17 de diciembre: quedan 15 días contando hoy.
  const p = monthGoalProgress(8200, 15000, new Date(2026, 11, 17, 12));
  assert.equal(p.daysLeft, 15);
  assert.equal(p.remaining, 6800);
  assert.equal(Math.round(p.perDay), 453);
  assert.equal(p.reached, false);
  assert.ok(p.paceDiff < 0); // a día 17 deberías llevar ~8,226
});

test("meta alcanzada", () => {
  const p = monthGoalProgress(16000, 15000, new Date(2026, 11, 20));
  assert.equal(p.reached, true);
  assert.equal(p.remaining, 0);
  assert.equal(p.pct, 100);
});

test("sugerencia y lectura de la meta", () => {
  assert.equal(suggestGoal(12300), 14000);
  assert.equal(suggestGoal(0), 0);
  assert.equal(parseGoal("15000"), 15000);
  assert.equal(parseGoal("$15,000"), 15000);
  assert.equal(parseGoal(undefined), 0);
  assert.equal(parseGoal("abc"), 0);
});
