import { LockSimpleIcon } from "@phosphor-icons/react";
import { SectionHeader } from "@/components/ui/section-header";
import { usePlanGate, type GateKind } from "@/components/plans/PlanGate";

/** Lugar de un widget de Pro cuando estás en Gratis: dice qué ganarías, sin datos falsos. */
export function ProTeaser({ title, body, kind }: { title: string; body: string; kind: GateKind }) {
  const gate = usePlanGate();
  return (
    <section className="flex flex-col gap-4 border-t-2 border-text-primary pt-5">
      <SectionHeader title={title} />
      <div className="flex flex-col items-start gap-3 rounded-lg bg-surface-2 px-4 py-5">
        <p className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.06em] text-text-secondary">
          <LockSimpleIcon className="h-4 w-4" weight="bold" aria-hidden /> Pro
        </p>
        <p className="max-w-[46ch] text-[15px] text-text-secondary">{body}</p>
        <button
          type="button"
          onClick={() => gate.open(kind)}
          className="h-9 text-[14px] font-bold text-accent-text hover:underline"
        >
          Ver Pro
        </button>
      </div>
    </section>
  );
}
