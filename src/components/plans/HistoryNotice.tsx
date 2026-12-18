import { useArtisan } from "@/lib/artisan-store";
import { FREE_LIMITS } from "@/lib/plans";
import { usePlanGate } from "@/components/plans/PlanGate";

/** En Gratis: avisa que hay ventas de más de 30 días escondidas (no borradas). */
export function HistoryNotice() {
  const { hiddenSalesCount } = useArtisan();
  const gate = usePlanGate();
  if (hiddenSalesCount <= 0) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-surface-2 px-4 py-3 text-[14px] text-text-secondary">
      <span>
        Ves tus últimos {FREE_LIMITS.historyDays} días. Tienes {hiddenSalesCount}{" "}
        {hiddenSalesCount === 1 ? "venta anterior guardada" : "ventas anteriores guardadas"}.
      </span>
      <button
        type="button"
        onClick={() => gate.open("history")}
        className="h-9 font-bold text-accent-text hover:underline"
      >
        Verlas con Pro
      </button>
    </p>
  );
}
