import { useEffect, useMemo, useState } from "react";
import { CircleNotchIcon, MinusIcon, PlusIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import { toast } from "sonner";

import { Modal } from "@/components/ui/modal";
import { buttonClass } from "@/components/ui/button-styles";
import { formatMXNc, tracksStock, type PaymentMethod, type Sale } from "@/lib/artisan-data";
import { useArtisan } from "@/lib/artisan-store";
import { saleDates, saleStatus } from "@/lib/sale-display";
import { computeSettlement, type UnsoldAction } from "@/lib/sale-settlement";

/**
 * Cobrar una nota pendiente. Antes de cobrar se puede ajustar cuántas piezas se
 * vendieron de verdad (consignación), o cancelar la nota si ya no aplica.
 */
export function CobrarSheet({
  sale,
  onClose,
  onSettled,
  onCancelled,
}: {
  sale: Sale | null;
  onClose: () => void;
  onSettled?: (sale: Sale) => void;
  onCancelled?: (saleId: string) => void;
}) {
  const { settleSale, cancelSale, allProducts } = useArtisan();
  const [sold, setSold] = useState<Record<string, number>>({});
  const [unsoldAction, setUnsoldAction] = useState<UnsoldAction>("restock");
  const [payment, setPayment] = useState<PaymentMethod>("Efectivo");
  const [mode, setMode] = useState<"cobrar" | "cancelar">("cobrar");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sale) return;
    setSold({});
    setUnsoldAction("restock");
    setPayment(sale.payment === "Transferencia" ? "Transferencia" : "Efectivo");
    setMode("cobrar");
    setBusy(false);
    setError(null);
  }, [sale?.id]);

  const preview = useMemo(
    () => (sale ? computeSettlement(sale, sold, unsoldAction) : null),
    [sale, sold, unsoldAction],
  );

  if (!sale || !preview) return null;

  const anyTracked = sale.items.some((i) => {
    const p = allProducts.find((x) => x.id === i.productId);
    return p ? tracksStock(p) : false;
  });
  const changed = preview.total !== sale.total;
  const dates = saleDates(sale);
  const status = saleStatus(sale);
  const totalPieces = sale.items.reduce((n, i) => n + i.qty, 0);

  const close = () => {
    if (!busy) onClose();
  };

  const handleCobrar = async () => {
    setBusy(true);
    setError(null);
    try {
      const settled = await settleSale(sale.id, sold, unsoldAction, payment);
      toast.success(`Cobraste ${formatMXNc(settled.total)} a ${sale.clientName}`);
      onSettled?.(settled);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cobrar. Inténtalo otra vez.");
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    setBusy(true);
    setError(null);
    try {
      await cancelSale(sale.id, unsoldAction === "restock");
      toast.success(`Cancelaste la nota de ${sale.clientName}`);
      onCancelled?.(sale.id);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cancelar. Inténtalo otra vez.");
    } finally {
      setBusy(false);
    }
  };

  const piecesQuestion = (count: number) => (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-[14px] font-semibold text-text-primary">
        {count === 1 ? "¿Qué pasó con la pieza?" : `¿Qué pasó con las ${count} piezas?`}
      </legend>
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            {
              value: "restock",
              label: "Las recuperé",
              hint: anyTracked ? "Vuelven a tu inventario" : "Las puedes volver a vender",
            },
            { value: "merma", label: "Se perdieron", hint: "Cuentan como merma" },
          ] as const
        ).map((o) => (
          <label
            key={o.value}
            className={clsx(
              "flex min-h-[56px] cursor-pointer flex-col justify-center rounded-md border px-3 py-2 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-text-primary/40",
              unsoldAction === o.value
                ? "border-text-primary bg-surface-2"
                : "border-border hover:border-text-primary",
            )}
          >
            <input
              type="radio"
              name="unsold-action"
              value={o.value}
              checked={unsoldAction === o.value}
              onChange={() => setUnsoldAction(o.value)}
              className="sr-only"
            />
            <span className="text-[14px] font-semibold">{o.label}</span>
            <span className="text-[12px] text-text-muted">{o.hint}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );

  const errorBox = error && (
    <p role="alert" className="rounded-md bg-danger-bg px-3 py-2.5 text-[13px] text-danger">
      {error}
    </p>
  );

  if (mode === "cancelar") {
    return (
      <Modal
        open
        onClose={close}
        size="sm"
        dismissible={!busy}
        title="¿Cancelar esta nota?"
        description={`${sale.clientName} · ${formatMXNc(sale.total)} · ${dates.day}`}
        footer={
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setMode("cobrar");
                setError(null);
              }}
              className={buttonClass({ variant: "secondary" })}
            >
              Volver
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleCancel}
              className={buttonClass({ variant: "danger" })}
            >
              {busy && <CircleNotchIcon className="h-4 w-4 animate-spin" />}
              Cancelar nota
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-5">
          <p className="text-[14px] leading-relaxed text-text-secondary">
            La nota deja de contar en tus ventas y en lo que te deben. No se puede deshacer.
          </p>
          {piecesQuestion(totalPieces)}
          {errorBox}
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      open
      onClose={close}
      size="sm"
      dismissible={!busy}
      title={`Cobrar a ${sale.clientName}`}
      description={`Nota del ${dates.day} · ${status.label}`}
      footer={
        <>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setMode("cancelar");
              setError(null);
            }}
            className="inline-flex h-11 items-center justify-center rounded-md px-4 text-[14px] font-semibold text-danger transition hover:bg-danger-bg disabled:opacity-50 sm:mr-auto"
          >
            Cancelar nota
          </button>
          <button
            type="button"
            disabled={busy || preview.soldPieces === 0}
            onClick={handleCobrar}
            className={buttonClass({ variant: "cta" })}
          >
            {busy && <CircleNotchIcon className="h-4 w-4 animate-spin" />}
            Cobrar {formatMXNc(preview.total)}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <section aria-labelledby="sold-title" className="flex flex-col">
          <h3 id="sold-title" className="text-[14px] font-semibold">
            ¿Cuánto se vendió?
          </h3>
          <p className="mb-2 text-[13px] text-text-muted">
            Si te regresaron piezas, bájale aquí antes de cobrar.
          </p>
          <ul className="flex flex-col">
            {sale.items
              .filter((i) => i.qty > 0)
              .map((item) => {
                const qty = sold[item.productId] ?? item.qty;
                const set = (n: number) =>
                  setSold((s) => ({
                    ...s,
                    [item.productId]: Math.min(item.qty, Math.max(0, n)),
                  }));
                return (
                  <li
                    key={item.productId}
                    className="flex items-center gap-3 border-t border-border-soft py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-semibold">{item.productName}</p>
                      <p className="text-[13px] text-text-muted tabular-nums">
                        {qty === item.qty ? `${item.qty} de ${item.qty}` : `${qty} de ${item.qty} dejadas`}
                        {" · "}
                        {formatMXNc(qty * item.unitPrice)}
                      </p>
                    </div>
                    <div className="flex items-center">
                      <button
                        type="button"
                        aria-label={`Una ${item.productName} menos`}
                        disabled={busy || qty === 0}
                        onClick={() => set(qty - 1)}
                        className="flex h-11 w-11 items-center justify-center rounded-md border border-border transition hover:border-text-primary disabled:opacity-40"
                      >
                        <MinusIcon className="h-4 w-4" weight="bold" />
                      </button>
                      <span className="w-10 text-center font-display text-[18px] font-bold tabular-nums">
                        {qty}
                      </span>
                      <button
                        type="button"
                        aria-label={`Una ${item.productName} más`}
                        disabled={busy || qty === item.qty}
                        onClick={() => set(qty + 1)}
                        className="flex h-11 w-11 items-center justify-center rounded-md border border-border transition hover:border-text-primary disabled:opacity-40"
                      >
                        <PlusIcon className="h-4 w-4" weight="bold" />
                      </button>
                    </div>
                  </li>
                );
              })}
          </ul>
          <div className="flex items-baseline justify-between border-t-2 border-text-primary pt-3">
            <span className="text-[14px] font-semibold">Total a cobrar</span>
            <span className="flex items-baseline gap-2 tabular-nums">
              {changed && (
                <span className="text-[14px] text-text-muted line-through">
                  {formatMXNc(sale.total)}
                </span>
              )}
              <span className="font-display text-[24px] font-black">
                {formatMXNc(preview.total)}
              </span>
            </span>
          </div>
        </section>

        {preview.soldPieces === 0 ? (
          <p className="rounded-md bg-surface-2 px-3 py-2.5 text-[13px] text-text-secondary">
            Si no se vendió nada, mejor cancela la nota.
          </p>
        ) : (
          preview.unsoldPieces > 0 && piecesQuestion(preview.unsoldPieces)
        )}

        <fieldset className="flex flex-col">
          <legend className="mb-2 text-[14px] font-semibold">¿Cómo te pagaron?</legend>
          <div className="grid grid-cols-2 gap-2">
            {(["Efectivo", "Transferencia"] as PaymentMethod[]).map((m) => (
              <label
                key={m}
                className={clsx(
                  "flex h-11 cursor-pointer items-center justify-center rounded-md border text-[14px] font-semibold transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-text-primary/40",
                  payment === m
                    ? "border-text-primary bg-text-primary text-primary-foreground"
                    : "border-border hover:border-text-primary",
                )}
              >
                <input
                  type="radio"
                  name="cobro-payment"
                  value={m}
                  checked={payment === m}
                  onChange={() => setPayment(m)}
                  className="sr-only"
                />
                {m}
              </label>
            ))}
          </div>
        </fieldset>

        {errorBox}
      </div>
    </Modal>
  );
}
