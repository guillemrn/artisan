import { useState, type FormEvent } from "react";
import { PencilSimpleIcon } from "@phosphor-icons/react";
import { formatMXN } from "@/lib/artisan-data";
import { monthGoalProgress, parseGoal } from "@/lib/month-goal";
import { SectionHeader } from "@/components/ui/section-header";
import { buttonClass } from "@/components/ui/button-styles";

const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

/**
 * Meta de cobro del mes: cuánto llevas, cuánto falta y cuánto necesitas al día.
 * Siempre es el mes en curso, sin importar el periodo elegido arriba.
 */
export function MonthGoal({
  collected,
  lastMonth,
  goal,
  suggested,
  onSave,
}: {
  collected: number;
  lastMonth: number;
  goal: number;
  suggested: number;
  onSave: (goal: number) => Promise<boolean>;
}) {
  const now = new Date();
  const month = MONTHS[now.getMonth()];
  const [editing, setEditing] = useState(false);
  const hasGoal = goal > 0;
  const p = monthGoalProgress(collected, goal, now);

  return (
    <section className="flex flex-col gap-4 border-t-2 border-text-primary pt-5">
      <SectionHeader
        title={`Meta de ${month}`}
        subtitle="Lo que cobras este mes"
        action={
          hasGoal && !editing ? (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-md px-2 text-[14px] font-bold text-accent-text hover:bg-surface-2"
            >
              <PencilSimpleIcon className="h-4 w-4" aria-hidden />
              Cambiar
            </button>
          ) : undefined
        }
      />

      {editing || !hasGoal ? (
        <GoalForm
          initial={hasGoal ? goal : suggested}
          lastMonth={lastMonth}
          isFirst={!hasGoal}
          onCancel={hasGoal ? () => setEditing(false) : undefined}
          onSave={async (value) => {
            const ok = await onSave(value);
            if (ok) setEditing(false);
          }}
        />
      ) : (
        <>
          <p className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
            <span className="font-display text-[32px] font-black leading-none tracking-[-0.02em]">
              {formatMXN(collected)}
            </span>
            <span className="text-[15px] text-text-secondary">de {formatMXN(goal)}</span>
          </p>

          <div>
            <div
              role="progressbar"
              aria-label={`Llevas ${Math.round(p.pct)}% de tu meta`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(p.pct)}
              className="relative h-3 rounded-sm bg-surface-2"
            >
              <span
                className={`animate-bar-in absolute inset-y-0 left-0 rounded-sm ${
                  p.reached ? "bg-success" : "bg-cta"
                }`}
                style={{ width: `${Math.max(p.pct, collected > 0 ? 2 : 0)}%` }}
              />
              {!p.reached && (
                <span
                  aria-hidden
                  title="Donde deberías ir hoy"
                  className="absolute -bottom-1 -top-1 w-0.5 bg-text-primary"
                  style={{ left: `calc(${p.expectedPct}% - 1px)` }}
                />
              )}
            </div>
            <div className="mt-1.5 flex justify-between text-[12px] text-text-muted">
              <span className="font-bold text-text-primary">{Math.round(p.pct)}%</span>
              {!p.reached && <span>La raya es donde deberías ir hoy</span>}
            </div>
          </div>

          {p.reached ? (
            <p className="rounded-md bg-success-bg px-3 py-2.5 text-[15px] font-semibold text-success">
              Llegaste a tu meta.{" "}
              {collected > goal && <>Llevas {formatMXN(collected - goal)} de más.</>}
            </p>
          ) : (
            <div className="border-t border-border-soft pt-3 tabular-nums">
              <p className="text-[15px]">
                Te faltan <strong>{formatMXN(p.remaining)}</strong> en {p.daysLeft}{" "}
                {p.daysLeft === 1 ? "día" : "días"}
              </p>
              <p className="mt-0.5 text-[18px] font-black">
                {formatMXN(Math.ceil(p.perDay))} al día para llegar
              </p>
              <p
                className={`mt-1 text-[13px] font-bold ${p.paceDiff >= 0 ? "text-success" : "text-warning"}`}
              >
                {Math.abs(p.paceDiff) < 1
                  ? "Vas justo al ritmo"
                  : p.paceDiff > 0
                    ? `Vas ${formatMXN(p.paceDiff)} arriba del ritmo`
                    : `Vas ${formatMXN(-p.paceDiff)} abajo del ritmo`}
              </p>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function GoalForm({
  initial,
  lastMonth,
  isFirst,
  onCancel,
  onSave,
}: {
  initial: number;
  lastMonth: number;
  isFirst: boolean;
  onCancel?: () => void;
  onSave: (goal: number) => Promise<void>;
}) {
  const [value, setValue] = useState(initial > 0 ? String(initial) : "");
  const [saving, setSaving] = useState(false);
  const amount = parseGoal(value);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!amount) return;
    setSaving(true);
    await onSave(amount);
    setSaving(false);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      {isFirst && (
        <p className="text-[15px] text-text-secondary">
          Ponte una meta de cobro y te decimos cuánto necesitas vender al día para llegar.
        </p>
      )}
      <label className="flex max-w-[340px] flex-col gap-1.5">
        <span className="text-[13px] font-semibold">¿Cuánto quieres cobrar este mes?</span>
        <span className="flex h-12 items-center rounded-md border border-border bg-surface px-3 focus-within:border-text-primary">
          <span className="text-[18px] font-bold text-text-muted">$</span>
          <input
            inputMode="numeric"
            autoFocus={!isFirst}
            value={value}
            onChange={(e) => setValue(e.target.value.replace(/[^\d]/g, ""))}
            placeholder="15000"
            className="h-full w-full bg-transparent pl-1.5 text-[18px] font-bold tabular-nums outline-none"
          />
        </span>
        {lastMonth > 0 && (
          <span className="text-[13px] text-text-muted">
            El mes pasado cobraste {formatMXN(lastMonth)}.
          </span>
        )}
      </label>
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={!amount || saving}
          className={buttonClass({ variant: "primary", size: "md" })}
        >
          {saving ? "Guardando…" : "Guardar meta"}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className={buttonClass({ variant: "ghost", size: "md" })}
          >
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}
