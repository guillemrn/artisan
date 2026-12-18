import { test } from "node:test";
import assert from "node:assert/strict";
import { canAddMore, getEntitlements, historyCutoff, type Subscription } from "../src/lib/plans.ts";

const at = (iso: string) => new Date(iso);
const oldAccount = "2026-07-20T10:00:00Z";

test("antes del lanzamiento todo está abierto", () => {
  const e = getEntitlements({ now: at("2026-12-17T12:00:00Z"), userCreatedAt: oldAccount });
  assert.equal(e.access, "prelaunch");
  assert.equal(e.isPro, true);
  assert.equal(e.limits.products, null);
});

test("cuentas viejas: prueba de 14 días desde el lanzamiento", () => {
  const e = getEntitlements({ now: at("2027-01-20T12:00:00Z"), userCreatedAt: oldAccount });
  assert.equal(e.access, "trial");
  assert.equal(e.trialEndsAt.toISOString(), "2027-01-26T06:00:00.000Z");
  assert.equal(e.trialDaysLeft, 6);
  const after = getEntitlements({ now: at("2027-01-27T12:00:00Z"), userCreatedAt: oldAccount });
  assert.equal(after.access, "free");
  assert.equal(after.limits.products, 25);
  assert.equal(after.canExport, false);
});

test("cuentas nuevas: prueba desde que se registran", () => {
  const e = getEntitlements({ now: at("2027-02-10T12:00:00Z"), userCreatedAt: "2027-02-01T12:00:00Z" });
  assert.equal(e.access, "trial");
  assert.equal(e.trialDaysLeft, 5);
});

test("Pro de pago, pago atrasado y cancelado", () => {
  const sub = (s: Partial<Subscription>): Subscription => ({
    plan: "pro",
    status: "active",
    interval: "month",
    current_period_end: "2027-03-01T00:00:00Z",
    cancel_at_period_end: false,
    founder: true,
    ...s,
  });
  const now = at("2027-03-05T00:00:00Z");
  assert.equal(getEntitlements({ now, userCreatedAt: oldAccount, subscription: sub({}) }).access, "paid");
  assert.equal(
    getEntitlements({ now, userCreatedAt: oldAccount, subscription: sub({ status: "past_due" }) }).access,
    "paid",
  ); // dentro de los 7 días de gracia
  assert.equal(
    getEntitlements({ now: at("2027-03-10T00:00:00Z"), userCreatedAt: oldAccount, subscription: sub({ status: "past_due" }) })
      .access,
    "free",
  );
  assert.equal(
    getEntitlements({ now, userCreatedAt: oldAccount, subscription: sub({ status: "canceled" }) }).access,
    "free",
  );
});

test("topes y corte de historial", () => {
  assert.equal(canAddMore(25, 24), true);
  assert.equal(canAddMore(25, 25), false);
  assert.equal(canAddMore(null, 999), true);
  const free = getEntitlements({ now: at("2027-03-01T00:00:00Z"), userCreatedAt: oldAccount });
  assert.equal(historyCutoff(free, at("2027-03-31T00:00:00Z"))?.toISOString(), "2027-03-01T00:00:00.000Z");
});
