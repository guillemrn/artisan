/**
 * Cálculos de la meta de cobro del mes. Funciones puras para poder probarlas.
 * "Ritmo" = lo que deberías llevar si cobraras lo mismo cada día del mes.
 */
export type MonthGoalProgress = {
  collected: number;
  goal: number;
  pct: number; // 0–100, tope en 100
  remaining: number; // 0 si ya llegaste
  daysLeft: number; // incluye hoy
  perDay: number; // lo que falta repartido en los días que quedan
  expected: number; // lo que deberías llevar a esta fecha
  expectedPct: number; // 0–100, para la marca en la barra
  paceDiff: number; // collected − expected (negativo = vas abajo)
  reached: boolean;
};

export function daysInMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

export function monthGoalProgress(
  collected: number,
  goal: number,
  now = new Date(),
): MonthGoalProgress {
  const total = daysInMonth(now);
  const day = now.getDate();
  const daysLeft = total - day + 1;
  const remaining = Math.max(0, goal - collected);
  const expected = goal * (day / total);
  return {
    collected,
    goal,
    pct: goal > 0 ? Math.min(100, (collected / goal) * 100) : 0,
    remaining,
    daysLeft,
    perDay: daysLeft > 0 ? remaining / daysLeft : remaining,
    expected,
    expectedPct: Math.min(100, (day / total) * 100),
    paceDiff: collected - expected,
    reached: goal > 0 && collected >= goal,
  };
}

/** Meta sugerida: lo del mes pasado más 10 %, redondeado a los $500 de arriba. */
export function suggestGoal(lastMonth: number) {
  if (lastMonth <= 0) return 0;
  return Math.ceil((lastMonth * 1.1) / 500) * 500;
}

/** Lee la meta guardada (texto en user_metadata) como número; 0 si no hay. */
export function parseGoal(raw: unknown) {
  const n = Number(String(raw ?? "").replace(/[^\d.]/g, ""));
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}
