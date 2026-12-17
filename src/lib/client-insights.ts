import type { Client, Sale } from "./artisan-data";

/**
 * Lo que la lista de Clientes necesita para decidir a quién atender primero.
 * Funciones puras: se prueban sin React.
 */
export type ClientState = "debt" | "late" | "gone" | "ok" | "new";

export type ClientInsight = {
  client: Client;
  count: number;
  total: number;
  monthTotal: number;
  debt: number;
  debtSales: Sale[]; // por cobrar, la más vieja primero
  firstAt: string | null;
  lastAt: string | null;
  daysSince: number | null;
  /** Días promedio entre ventas en los últimos 90 días; null si hay muy pocas. */
  every: number | null;
  soldPieces: number;
  returnedPieces: number;
  /** Piezas regresadas por cada 100 vendidas. */
  returnPct: number;
  state: ClientState;
};

const DAY = 86_400_000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Ya tardó: más del doble de lo normal y al menos 3 días más. */
export function isLate(daysSince: number, every: number) {
  return daysSince > Math.max(every * 2, every + 3);
}

export function clientInsights(
  clients: Client[],
  sales: Sale[],
  now = new Date(),
): ClientInsight[] {
  const byClient = new Map<string, Sale[]>();
  for (const s of sales) {
    const list = byClient.get(s.clientId);
    if (list) list.push(s);
    else byClient.set(s.clientId, [s]);
  }
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const windowStart = now.getTime() - 90 * DAY;
  const today = startOfDay(now);

  return clients.map((client) => {
    const list = (byClient.get(client.id) ?? [])
      .slice()
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    let total = 0;
    let monthTotal = 0;
    let debt = 0;
    let soldPieces = 0;
    let returnedPieces = 0;
    const debtSales: Sale[] = [];
    const recent: number[] = [];
    for (const s of list) {
      const t = new Date(s.createdAt).getTime();
      const amount = s.payment === "Cortesía" ? 0 : s.total;
      total += amount;
      if (t >= monthStart) monthTotal += amount;
      if (s.status === "Pendiente") {
        debt += s.total;
        debtSales.push(s);
      }
      for (const i of s.items) {
        soldPieces += i.qty;
        returnedPieces += i.returnQty ?? 0;
      }
      if (t >= windowStart) recent.push(startOfDay(new Date(t)));
    }
    const days = [...new Set(recent)];
    const every =
      days.length >= 3
        ? Math.max(1, Math.round((days[days.length - 1] - days[0]) / DAY / (days.length - 1)))
        : null;
    const lastAt = list.length ? list[list.length - 1].createdAt : null;
    const daysSince = lastAt ? Math.round((today - startOfDay(new Date(lastAt))) / DAY) : null;

    let state: ClientState = "ok";
    if (!lastAt) state = "new";
    else if (debt > 0) state = "debt";
    else if (daysSince !== null && daysSince > 60) state = "gone";
    else if (every !== null && daysSince !== null && isLate(daysSince, every)) state = "late";

    return {
      client,
      count: list.length,
      total,
      monthTotal,
      debt,
      debtSales,
      firstAt: list.length ? list[0].createdAt : null,
      lastAt,
      daysSince,
      every,
      soldPieces,
      returnedPieces,
      returnPct: soldPieces > 0 ? Math.round((returnedPieces / soldPieces) * 100) : 0,
      state,
    };
  });
}

// Los que dejaron de comprar hace meses van al final, para no tapar a los activos.
const RANK: Record<ClientState, number> = { debt: 0, late: 1, ok: 2, gone: 3, new: 4 };

/** Lo más urgente primero: te deben, ya tardaron, el resto por lo de este mes; al final los que dejaron de comprar. */
export function sortByUrgency(a: ClientInsight, b: ClientInsight) {
  if (RANK[a.state] !== RANK[b.state]) return RANK[a.state] - RANK[b.state];
  if (a.state === "debt") return b.debt - a.debt;
  if (a.state === "late")
    return (b.daysSince ?? 0) / (b.every ?? 1) - (a.daysSince ?? 0) / (a.every ?? 1);
  if (a.state === "gone") return (a.daysSince ?? 0) - (b.daysSince ?? 0);
  if (b.monthTotal !== a.monthTotal) return b.monthTotal - a.monthTotal;
  return b.total - a.total;
}

export function everyLabel(i: Pick<ClientInsight, "every" | "state" | "count">) {
  if (i.state === "gone") return "Ya no compra";
  if (i.every === null) return i.count > 0 ? "Pocas ventas" : "—";
  return i.every === 1 ? "Diario" : `Cada ${i.every} días`;
}

/** Retorno alto: vale la pena revisar cuánto le dejas. */
export const HIGH_RETURN_PCT = 25;

/**
 * Avisos de "Para hoy" que la persona decidió no ver.
 * - dismissed: oculto hasta que cambie algo (nueva venta, otra deuda).
 * - muted: nunca avisar de ese cliente.
 */
export type AlertPrefs = {
  dismissed: Record<string, string>;
  muted: string[];
  /** Tipos de aviso apagados en Ajustes. */
  off: { debt?: boolean; late?: boolean };
};

export function parseAlertPrefs(raw: unknown): AlertPrefs {
  try {
    const v = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (v && typeof v === "object") {
      const o = v as Partial<AlertPrefs>;
      return {
        dismissed: o.dismissed && typeof o.dismissed === "object" ? o.dismissed : {},
        muted: Array.isArray(o.muted) ? o.muted.filter((x) => typeof x === "string") : [],
        off: o.off && typeof o.off === "object" ? { debt: !!o.off.debt, late: !!o.off.late } : {},
      };
    }
  } catch {
    // dato dañado: empezamos sin preferencias
  }
  return { dismissed: {}, muted: [], off: {} };
}

/** Identifica la situación actual: si cambia, el aviso vuelve a salir. */
export function alertKey(i: ClientInsight) {
  if (i.state === "debt") return `debt:${i.debtSales[0]?.id ?? ""}:${i.debt}`;
  if (i.state === "late") return `late:${i.lastAt ?? ""}`;
  return "";
}

export type AlertVisibility = "show" | "dismissed" | "muted" | "off";

export function alertVisibility(i: ClientInsight, prefs: AlertPrefs): AlertVisibility {
  if ((i.state === "debt" && prefs.off.debt) || (i.state === "late" && prefs.off.late))
    return "off";
  if (prefs.muted.includes(i.client.id)) return "muted";
  return prefs.dismissed[i.client.id] === alertKey(i) ? "dismissed" : "show";
}
