import { ReceiptIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";

import { Modal } from "@/components/ui/modal";
import { buttonClass } from "@/components/ui/button-styles";
import { formatMXN, formatMXNc, type Sale } from "@/lib/artisan-data";
import { saleDates, saleItemsSummary, saleStatus } from "@/lib/sale-display";

/** Una nota con más de esto se marca como vieja: probablemente ya no refleja lo que pasó. */
const OLD_AFTER_DAYS = 14;

function daysSince(iso: string) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}

/**
 * Todas las notas por cobrar, sin importar el periodo. Una fila por nota:
 * quién, cuánto, desde cuándo y un solo botón para cobrarla (o ajustarla).
 */
export function PendingSalesSheet({
  open,
  onClose,
  sales,
  total,
  onCobrar,
  onOpenTicket,
}: {
  open: boolean;
  onClose: () => void;
  sales: Sale[];
  total: number;
  onCobrar: (sale: Sale) => void;
  /** Abre el panel de la venta con todas las notas en orden, para pasar de una a otra. */
  onOpenTicket: (sale: Sale, orderedIds: string[]) => void;
}) {
  const oldest = [...sales].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title="Por cobrar"
      description="Todas tus notas abiertas, de cualquier fecha."
    >
      {sales.length === 0 ? (
        <p className="py-8 text-center text-[15px] text-text-secondary">
          No te deben nada. Cuando dejes una nota pendiente, aparece aquí.
        </p>
      ) : (
        <div className="flex flex-col">
          <p className="pb-4 tabular-nums">
            <span className="font-display text-[32px] font-black leading-none tracking-[-0.02em]">
              {formatMXN(total)}
            </span>{" "}
            <span className="text-[14px] text-text-secondary">
              en {sales.length} {sales.length === 1 ? "nota" : "notas"}
            </span>
          </p>

          <ul className="flex flex-col border-t-2 border-text-primary">
            {oldest.map((s) => {
              const days = daysSince(s.createdAt);
              const isOld = days >= OLD_AFTER_DAYS;
              const items = saleItemsSummary(s);
              const status = saleStatus(s);
              return (
                <li
                  key={s.id}
                  className="flex items-center gap-3 border-b border-border-soft py-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-[15px] font-semibold">{s.clientName}</span>
                      <span className="shrink-0 text-[15px] font-bold tabular-nums">
                        {formatMXNc(s.total)}
                      </span>
                    </p>
                    <p className="truncate text-[13px] text-text-muted">
                      {items.sold || items.changes}
                    </p>
                    <p className="text-[12px] text-text-muted">
                      {status.label} · {saleDates(s).day}
                      {days > 0 && (
                        <span className={clsx(isOld && "font-semibold text-warning")}>
                          {" · "}
                          {days === 1 ? "hace 1 día" : `hace ${days} días`}
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenTicket(s, oldest.map((x) => x.id))}
                      aria-label={`Ver ticket de ${s.clientName}`}
                      title="Ver ticket"
                      className="flex h-11 w-11 items-center justify-center rounded-md text-text-secondary transition hover:bg-surface-2 hover:text-text-primary"
                    >
                      <ReceiptIcon className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onCobrar(s)}
                      className={buttonClass({ variant: "primary", size: "md" })}
                    >
                      Cobrar
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          {oldest.some((s) => daysSince(s.createdAt) >= OLD_AFTER_DAYS) && (
            <p className="pt-4 text-[13px] text-text-muted">
              ¿Una nota ya no refleja lo que pasó? Al cobrarla puedes ajustar las piezas o
              cancelarla.
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}
