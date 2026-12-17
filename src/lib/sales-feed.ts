import { isWalkInClient, type Sale } from "./artisan-data.ts";
import { isInRange, type DateRange } from "./date-range.ts";

/** Mismos periodos que el inicio. */
export type FeedPeriod = "Hoy" | "Semana" | "Mes" | "Año" | "Todo" | "Rango";
export type FeedFilter = "todas" | "por-cobrar" | "con-cambio" | "mostrador" | "transferencia";

const DAY = 86_400_000;

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function periodStart(period: FeedPeriod, now = new Date()): number | null {
  if (period === "Hoy") return startOfDay(now);
  if (period === "Semana") {
    const day = now.getDay() === 0 ? 6 : now.getDay() - 1; // lunes a domingo
    return startOfDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - day));
  }
  if (period === "Mes") return new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  if (period === "Año") return new Date(now.getFullYear(), 0, 1).getTime();
  return null;
}

export function isInPeriod(
  iso: string,
  period: FeedPeriod,
  range: DateRange | null,
  now = new Date(),
): boolean {
  const t = new Date(iso).getTime();
  if (period === "Rango") return range ? isInRange(t, range) : true;
  const start = periodStart(period, now);
  return start === null || t >= start;
}

/** "Vendiste hoy", "Vendiste en diciembre"… */
export function periodPhrase(period: FeedPeriod, now = new Date()): string {
  if (period === "Hoy") return "hoy";
  if (period === "Semana") return "esta semana";
  if (period === "Mes") return `en ${now.toLocaleDateString("es-MX", { month: "long" })}`;
  if (period === "Año") return `en ${now.getFullYear()}`;
  if (period === "Rango") return "en el rango";
  return "en total";
}

export const saleAmount = (s: Sale) => (s.payment === "Cortesía" ? 0 : s.total);
export const returnedPieces = (s: Sale) =>
  s.items.reduce((n, i) => n + (i.returnQty ?? 0), 0);

export function matchesFilter(s: Sale, filter: FeedFilter): boolean {
  if (filter === "por-cobrar") return s.status === "Pendiente";
  if (filter === "con-cambio") return returnedPieces(s) > 0;
  if (filter === "mostrador") return isWalkInClient(s.clientId);
  if (filter === "transferencia") return s.payment === "Transferencia";
  return true;
}

export function matchesSearch(s: Sale, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    s.clientName.toLowerCase().includes(q) ||
    s.id.toLowerCase().includes(q) ||
    s.items.some((i) => i.productName.toLowerCase().includes(q))
  );
}

export type FeedSummary = {
  total: number;
  count: number;
  clients: number;
  average: number;
  returned: number;
  salesWithChanges: number;
};

export function summarize(sales: Sale[]): FeedSummary {
  const clients = new Set<string>();
  let total = 0;
  let returned = 0;
  let salesWithChanges = 0;
  let sold = 0;
  for (const s of sales) {
    total += saleAmount(s);
    if (s.items.some((i) => i.qty > 0)) sold += 1;
    if (!isWalkInClient(s.clientId)) clients.add(s.clientId);
    const r = returnedPieces(s);
    returned += r;
    if (r > 0) salesWithChanges += 1;
  }
  return {
    total,
    count: sales.length,
    clients: clients.size,
    average: sold ? total / sold : 0,
    returned,
    salesWithChanges,
  };
}

export type FeedDay = {
  key: string;
  label: string;
  total: number;
  count: number;
  /** Ventas a clientes con nombre, más recientes primero. */
  sales: Sale[];
  /** Ventas de mostrador del día, juntas en una fila cuando son 2 o más. */
  walkIn: { sales: Sale[]; total: number } | null;
};

function dayKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function dayLabel(d: Date, now = new Date()): string {
  const diff = Math.round((startOfDay(now) - startOfDay(d)) / DAY);
  const weekday = d.toLocaleDateString("es-MX", { weekday: "long" });
  const date = d.toLocaleDateString("es-MX", { day: "numeric", month: "short" }).replace(".", "");
  const sameYear = d.getFullYear() === now.getFullYear();
  const suffix = sameYear ? "" : ` ${d.getFullYear()}`;
  if (diff === 0) return `Hoy, ${weekday} ${date}`;
  if (diff === 1) return `Ayer, ${weekday} ${date}`;
  return `${capitalize(weekday)} ${date}${suffix}`;
}

/** Agrupa por día de venta (entrega), del más reciente al más antiguo. */
export function groupByDay(sales: Sale[], now = new Date()): FeedDay[] {
  const map = new Map<string, Sale[]>();
  const sorted = [...sales].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  for (const s of sorted) {
    const key = dayKey(new Date(s.createdAt));
    const list = map.get(key);
    if (list) list.push(s);
    else map.set(key, [s]);
  }
  return Array.from(map.entries()).map(([key, list]) => {
    const walkIns = list.filter((s) => isWalkInClient(s.clientId));
    const grouped = walkIns.length >= 2;
    return {
      key,
      label: dayLabel(new Date(list[0].createdAt), now),
      total: list.reduce((n, s) => n + saleAmount(s), 0),
      count: list.length,
      sales: grouped ? list.filter((s) => !isWalkInClient(s.clientId)) : list,
      walkIn: grouped
        ? { sales: walkIns, total: walkIns.reduce((n, s) => n + saleAmount(s), 0) }
        : null,
    };
  });
}
