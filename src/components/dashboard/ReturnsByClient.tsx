import { ArrowsClockwiseIcon } from "@phosphor-icons/react";
import { formatMXNc } from "@/lib/artisan-data";
import { ColumnHeads, SectionHeader } from "@/components/ui/section-header";

export type ClientReturns = {
  id: string;
  name: string;
  returnedUnits: number;
  mermaCost: number;
  soldAmount: number;
};

const COLS = "minmax(0,1fr) 56px 88px 92px";

/** Widget: merma por tienda, en dinero (no mezcla productos distintos como si fueran lo mismo). */
export function ReturnsByClient({ rows }: { rows: ClientReturns[] }) {
  return (
    <section className="flex flex-col gap-5 border-t-2 border-text-primary pt-5">
      <SectionHeader
        title="Dónde te regresan producto"
        subtitle="Para ajustar cuánto le dejas a cada tienda"
      />
      {rows.length === 0 ? (
        <p className="flex items-center gap-2 rounded-lg bg-surface-2 px-4 py-5 text-[14px] text-text-muted">
          <ArrowsClockwiseIcon className="h-5 w-5 shrink-0" />
          Nadie te regresó producto en este periodo.
        </p>
      ) : (
        <div>
          <ColumnHeads
            template={COLS}
            columns={[
              { label: "Tienda" },
              { label: "Piezas", align: "right" },
              { label: "Merma", align: "right" },
              { label: "De su venta", align: "right" },
            ]}
          />
          <ul>
            {rows.map((r) => {
              const pct = r.soldAmount > 0 ? Math.round((r.mermaCost / r.soldAmount) * 100) : null;
              const tone = pct === null ? "" : pct >= 15 ? "text-danger" : pct >= 5 ? "text-warning" : "text-text-muted";
              return (
                <li
                  key={r.id}
                  className="grid items-center gap-3 border-b border-border-soft py-3 tabular-nums"
                  style={{ gridTemplateColumns: COLS }}
                >
                  <span className="truncate text-[15px] font-semibold">{r.name}</span>
                  <span className="text-right text-[14px] text-text-secondary">{r.returnedUnits}</span>
                  <span className="text-right text-[14px] text-text-secondary">
                    {formatMXNc(r.mermaCost)}
                  </span>
                  <span className="text-right">
                    {pct === null ? (
                      <span
                        title="Esta semana solo hubo cambios, sin venta"
                        className="rounded-sm bg-border-soft px-2 py-0.5 text-[12px] font-bold text-text-secondary"
                      >
                        Solo cambios
                      </span>
                    ) : (
                      <span className={`font-display text-[17px] font-black ${tone}`}>{pct}%</span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
