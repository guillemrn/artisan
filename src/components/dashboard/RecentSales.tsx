import { Link } from "@tanstack/react-router";
import { ArrowRightIcon, CaretRightIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import { formatMXN, type Sale } from "@/lib/artisan-data";
import { saleStatus } from "@/lib/sale-display";
import { useSaleDrawer } from "@/components/sales/SaleDrawer";
import { Badge } from "@/components/ui/badge";
import { ColumnHeads, SectionHeader } from "@/components/ui/section-header";

const COLS = "minmax(0,1fr) 76px 88px 16px";
const time = (iso: string) =>
  new Date(iso).toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" });

function itemsLine(s: Sale) {
  const sold = s.items.filter((i) => i.qty > 0).map((i) => `${i.productName} ×${i.qty}`);
  const changed = s.items.reduce((n, i) => n + (i.returnQty ?? 0), 0);
  const base = sold.length ? sold.join(", ") : "Solo cambio";
  return changed > 0 && sold.length ? `${base} · ${changed} de cambio` : base;
}

/** Ventas recientes en lista corta: cada fila abre el panel de la venta. */
export function RecentSales({ sales, total }: { sales: Sale[]; total: number }) {
  const drawer = useSaleDrawer();
  const ids = sales.map((s) => s.id);
  return (
    <section className="flex flex-col gap-5 border-t-2 border-text-primary pt-5">
      <SectionHeader
        title="Ventas recientes"
        subtitle={`Las últimas ${sales.length} del periodo`}
        action={
          total > sales.length ? (
            <Link
              to="/ventas"
              className="inline-flex items-center gap-1 text-[14px] font-bold text-accent-text hover:underline"
            >
              Ver las {total}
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
          <ColumnHeads
            template={COLS}
            columns={[
              { label: "Cliente" },
              { label: "Hora", align: "right" },
              { label: "Total", align: "right" },
              { label: "" },
            ]}
          />
          <ul>
            {sales.map((s) => {
              const status = saleStatus(s);
              const flag = status.label !== "Cobrada" ? status : null;
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => drawer?.openSale(s.id, ids)}
                    className={clsx(
                      "grid w-full items-center gap-3 border-b border-border-soft py-3 text-left tabular-nums transition hover:bg-surface-2",
                      drawer?.activeId === s.id && "bg-surface-2",
                    )}
                    style={{ gridTemplateColumns: COLS }}
                  >
                    <span className="min-w-0">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-[15px] font-semibold">{s.clientName}</span>
                        {flag && <Badge tone={flag.tone}>{flag.label}</Badge>}
                      </span>
                      <span className="block truncate text-[13px] text-text-muted">{itemsLine(s)}</span>
                    </span>
                    <span className="text-right text-[14px] text-text-secondary">{time(s.createdAt)}</span>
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
