import { Link } from "@tanstack/react-router";
import { ArrowRightIcon, CaretRightIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import { formatMXN, type Sale } from "@/lib/artisan-data";
import { saleStatus } from "@/lib/sale-display";
import { useSaleDrawer } from "@/components/sales/SaleDrawer";
import { Badge } from "@/components/ui/badge";
import { SectionHeader } from "@/components/ui/section-header";

/** Celular: cliente · total. Escritorio: tabla completa. */
const ROW =
  "grid items-center gap-3 grid-cols-[minmax(0,1fr)_88px_16px] md:grid-cols-[minmax(0,1.1fr)_minmax(0,1.6fr)_120px_132px_96px_16px] md:gap-4";
const HEAD = "text-[11px] font-bold uppercase tracking-[0.08em] text-text-muted";

function itemsLine(s: Sale) {
  const sold = s.items.filter((i) => i.qty > 0).map((i) => `${i.productName} ×${i.qty}`);
  const changed = s.items.reduce((n, i) => n + (i.returnQty ?? 0), 0);
  const base = sold.length ? sold.join(", ") : "Solo cambio";
  return changed > 0 && sold.length ? `${base} · ${changed} de cambio` : base;
}

function whenLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const time = d.toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" });
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (same(d, today)) return `Hoy, ${time}`;
  if (same(d, yesterday)) return `Ayer, ${time}`;
  const day = d.toLocaleDateString("es-MX", { day: "numeric", month: "short" }).replace(".", "");
  return `${day}, ${time}`;
}

function paymentLabel(s: Sale) {
  if (s.status === "Pendiente") return null; // lo dice el estado
  if (s.payment === "Cortesía") return "Cortesía";
  return s.payment;
}

/** Ventas recientes del periodo, en tabla a todo lo ancho. Cada fila abre el panel de la venta. */
export function RecentSales({ sales, total }: { sales: Sale[]; total: number }) {
  const drawer = useSaleDrawer();
  const ids = sales.map((s) => s.id);
  return (
    <section className="flex flex-col gap-5 border-t-2 border-text-primary pt-5">
      <SectionHeader
        title="Ventas recientes"
        subtitle={
          total > sales.length
            ? `Las últimas ${sales.length} de ${total} en el periodo`
            : "Todas las del periodo"
        }
        action={
          total > 0 ? (
            <Link
              to="/ventas"
              className="inline-flex h-9 items-center gap-1 text-[14px] font-bold text-accent-text hover:underline"
            >
              Ver todas en Ventas
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          ) : undefined
        }
      />
      {sales.length === 0 ? (
        <p className="rounded-lg bg-surface-2 px-4 py-5 text-[14px] text-text-muted">
          Todavía no hay ventas en este periodo.
        </p>
      ) : (
        <div>
          <div className={clsx(ROW, "border-b border-border pb-2")}>
            <span className={HEAD}>Cliente</span>
            <span className={clsx(HEAD, "hidden md:block")}>Productos</span>
            <span className={clsx(HEAD, "hidden md:block")}>Cuándo</span>
            <span className={clsx(HEAD, "hidden md:block")}>Pago</span>
            <span className={clsx(HEAD, "text-right")}>Total</span>
            <span />
          </div>
          <ul>
            {sales.map((s) => {
              const status = saleStatus(s);
              const pending = status.label !== "Cobrada" && status.label !== "Cortesía";
              const pay = paymentLabel(s);
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => drawer?.openSale(s.id, ids)}
                    className={clsx(
                      ROW,
                      "w-full border-b border-border-soft py-3 text-left tabular-nums transition hover:bg-surface-2",
                      drawer?.activeId === s.id && "bg-surface-2",
                    )}
                  >
                    <span className="min-w-0">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-[15px] font-semibold">{s.clientName}</span>
                        {pending && (
                          <Badge tone={status.tone} className="md:hidden">
                            {status.label}
                          </Badge>
                        )}
                      </span>
                      <span className="block truncate text-[13px] text-text-muted md:hidden">
                        {whenLabel(s.createdAt)} · {itemsLine(s)}
                      </span>
                    </span>
                    <span className="hidden truncate text-[14px] text-text-secondary md:block">
                      {itemsLine(s)}
                    </span>
                    <span className="hidden text-[14px] text-text-secondary md:block">
                      {whenLabel(s.createdAt)}
                    </span>
                    <span className="hidden md:block">
                      {pending ? (
                        <Badge tone={status.tone}>{status.label}</Badge>
                      ) : (
                        <span className="text-[14px] text-text-secondary">{pay}</span>
                      )}
                    </span>
                    <span className="text-right text-[16px] font-extrabold">
                      {formatMXN(s.payment === "Cortesía" ? 0 : s.total)}
                    </span>
                    <CaretRightIcon className="h-4 w-4 text-text-muted" aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
