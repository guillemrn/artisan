import { useState } from "react";
import { clsx } from "clsx";
import { formatMXN } from "@/lib/artisan-data";
import { ColumnHeads, SectionHeader } from "@/components/ui/section-header";

type Row = { name: string; value: number };

/**
 * Lo que más se movió: productos por unidades o clientes por dinero.
 * Los clientes van en pesos: sumar piezas de productos distintos no dice nada.
 */
export function TopMovers({ products, clients }: { products: Row[]; clients: Row[] }) {
  const [tab, setTab] = useState<"productos" | "clientes">("productos");
  const rows = (tab === "productos" ? products : clients).slice(0, 5);
  const max = Math.max(1, ...rows.map((r) => r.value));
  const isMoney = tab === "clientes";

  return (
    <section className="flex flex-col gap-5 border-t-2 border-text-primary pt-5">
      <SectionHeader
        title="Lo que más se movió"
        subtitle={isMoney ? "Lo que te compró cada cliente" : "Unidades entregadas en el periodo"}
        action={
          <div role="tablist" aria-label="Ver por" className="inline-flex rounded-md bg-surface-2 p-0.5">
            {(["productos", "clientes"] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={clsx(
                  "h-9 rounded px-3 text-[13px] font-bold capitalize transition",
                  tab === t ? "bg-surface shadow-[0_1px_2px_rgba(17,17,17,0.08)]" : "text-text-secondary",
                )}
              >
                {t}
              </button>
            ))}
          </div>
        }
      />
      {rows.length === 0 ? (
        <p className="rounded-lg bg-surface-2 px-4 py-5 text-[14px] text-text-muted">
          Sin ventas en este periodo.
        </p>
      ) : (
        <div>
          <ColumnHeads
            template="minmax(0,1fr) 88px"
            columns={[
              { label: isMoney ? "Cliente" : "Producto" },
              { label: isMoney ? "Compró" : "Unidades", align: "right" },
            ]}
          />
          <ul className="flex flex-col gap-3 pt-3">
            {rows.map((r, i) => (
              <li
                key={r.name}
                className="grid items-center gap-3 tabular-nums"
                style={{ gridTemplateColumns: "minmax(110px,180px) minmax(0,1fr) 88px" }}
              >
                <span className="truncate text-[14px]">{r.name}</span>
                <span className="h-3.5 rounded-sm bg-surface-2" aria-hidden>
                  <span
                    className={clsx("block h-3.5 rounded-sm", i === 0 ? "bg-cta" : "bg-text-primary")}
                    style={{ width: `${Math.max(3, (r.value / max) * 100)}%` }}
                  />
                </span>
                <span className="text-right text-[14px] font-bold">
                  {isMoney ? formatMXN(r.value) : r.value}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
