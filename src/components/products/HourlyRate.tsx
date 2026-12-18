import { useState } from "react";
import { clsx } from "clsx";
import { SpinnerGapIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Modal } from "@/components/ui/modal";
import { buttonClass } from "@/components/ui/button-styles";
import { formatMXN } from "@/lib/artisan-data";
import { num } from "@/lib/recipe";
import { useHourlyRate } from "@/lib/use-hourly-rate";

const HOURS = [80, 120, 160, 200];
const HOURS_HINT: Record<number, string> = {
  80: "Unas 4 horas al día, 5 días a la semana.",
  120: "Unas 6 horas al día, 5 días a la semana.",
  160: "8 horas al día, 5 días a la semana.",
  200: "8 horas al día, 6 días a la semana.",
};

const field =
  "h-12 w-full rounded-md border border-border bg-surface px-3 text-[16px] tabular-nums outline-none focus:border-text-primary focus:ring-3 focus:ring-cta/25";

/**
 * Calcula cuánto vale tu hora (lo que quieres ganar al mes ÷ horas que trabajas)
 * o deja escribirla directo. La usan Ajustes y la calculadora de costo.
 */
export function HourlyRateForm({
  onDone,
  onCancel,
  compact = false,
}: {
  /** Después de guardar, con la tarifa nueva. */
  onDone?: (rate: number) => void;
  onCancel?: () => void;
  /** En Ajustes: dos columnas en escritorio. */
  compact?: boolean;
}) {
  const { rate: current, setRate } = useHourlyRate();
  const [direct, setDirect] = useState(false);
  const [monthly, setMonthly] = useState("");
  const [hours, setHours] = useState("160");
  const [typed, setTyped] = useState(current ? String(current) : "");
  const [saving, setSaving] = useState(false);

  const h = num(hours);
  const m = num(monthly);
  const rate = direct ? num(typed) : m && h ? Math.round(m / h) : null;

  const save = async () => {
    if (!rate || saving) return;
    setSaving(true);
    try {
      const changed = await setRate(rate);
      toast.success(
        changed
          ? `Tu hora vale ${formatMXN(rate)}. Actualizamos el costo de ${changed} ${changed === 1 ? "producto" : "productos"}.`
          : `Tu hora vale ${formatMXN(rate)}.`,
      );
      onDone?.(rate);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No pudimos guardar tu hora.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {direct ? (
        <label className="block space-y-1.5">
          <span className="text-[14px] font-bold">Tu hora vale</span>
          <span className="relative block max-w-xs">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted">
              $
            </span>
            <input
              autoFocus
              inputMode="decimal"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="75"
              className={`${field} pl-7`}
            />
          </span>
        </label>
      ) : (
        <div className={clsx("grid gap-5", compact && "md:grid-cols-2")}>
          <label className="block space-y-1.5">
            <span className="text-[14px] font-bold">¿Cuánto quieres ganar al mes?</span>
            <span className="relative block">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted">
                $
              </span>
              <input
                inputMode="numeric"
                value={monthly}
                onChange={(e) => setMonthly(e.target.value)}
                placeholder="12,000"
                className={`${field} pl-7`}
              />
            </span>
            <span className="block text-[13px] text-text-muted">
              Lo que le pagarías a alguien por hacer tu trabajo.
            </span>
          </label>
          <fieldset className="space-y-1.5">
            <legend className="mb-1.5 text-[14px] font-bold">
              ¿Cuántas horas trabajas al mes?
            </legend>
            <div role="radiogroup" aria-label="Horas al mes" className="grid grid-cols-4 gap-1.5">
              {HOURS.map((n) => {
                const on = h === n;
                return (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setHours(String(n))}
                    className={clsx(
                      "h-12 rounded-full border text-[15px] font-bold tabular-nums transition",
                      on
                        ? "border-text-primary bg-text-primary text-surface"
                        : "border-border bg-surface hover:border-text-primary",
                    )}
                  >
                    {n} h
                  </button>
                );
              })}
            </div>
            <span className="block text-[13px] text-text-muted">
              {h && HOURS_HINT[h]
                ? HOURS_HINT[h]
                : "Cuenta solo las horas que trabajas en tus productos."}
            </span>
          </fieldset>
        </div>
      )}

      <div
        className={clsx(
          "flex items-baseline justify-between gap-3 rounded-lg px-4 py-3",
          compact ? "bg-surface" : "bg-surface-2",
        )}
      >
        <span className="text-[15px]">Tu hora vale</span>
        <strong className="font-display text-[28px] font-black tabular-nums tracking-[-0.02em]">
          {rate ? (
            formatMXN(rate)
          ) : (
            <span className="text-[16px] font-semibold text-text-muted">Escribe los datos</span>
          )}
        </strong>
      </div>

      <button
        type="button"
        onClick={() => setDirect((d) => !d)}
        className="h-11 text-[15px] font-bold text-accent-text hover:underline"
      >
        {direct ? "Ayúdame a calcularla" : "Ya sé cuánto vale, la escribo"}
      </button>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className={buttonClass({ variant: "secondary" })}
          >
            Cancelar
          </button>
        )}
        <button
          type="button"
          onClick={save}
          disabled={!rate || saving}
          className={buttonClass({
            variant: "cta",
            size: "lg",
            className: "sm:h-11 sm:text-[14px]",
          })}
        >
          {saving && <SpinnerGapIcon weight="bold" className="h-5 w-5 animate-spin" />}
          {rate ? `Usar ${formatMXN(rate)} la hora` : "Usar esta hora"}
        </button>
      </div>
    </div>
  );
}

/** La misma calculadora, en una hoja (desde el costo de un producto). */
export function HourlyRateSheet({
  open,
  onClose,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  onDone?: (rate: number) => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="¿Cuánto vale tu hora?"
      description="La pones una vez y sirve para todos tus productos. Puedes cambiarla en Ajustes."
    >
      <HourlyRateForm
        onDone={(r) => {
          onDone?.(r);
          onClose();
        }}
      />
    </Modal>
  );
}
