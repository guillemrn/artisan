import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useEffect, useMemo, useState } from "react";
import { useArtisan } from "@/lib/artisan-store";
import { AlertCircle, ArrowLeft, ArrowRight, Calculator, Check, X } from "lucide-react";
import { ModalSuccessState } from "@/components/ui/ModalSuccessState";
import { formatMXN, type Product } from "@/lib/artisan-data";
import type { ProductCosting } from "@/lib/product-costing";
import { CostCalculator } from "./CostCalculator";
import { usePlanGate } from "@/components/plans/PlanGate";

type Props = {
  onClose: () => void;
  onCreate: (product: Product, costing?: ProductCosting) => Promise<void>;
};

const numberValue = (value: string) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

function marginFor(price: number, cost: number) {
  if (price <= 0) return 0;
  return ((price - cost) / price) * 100;
}

export function ProductCreationFlow({ onClose, onCreate }: Props) {
  const { inventoryEnabled, canAdd } = useArtisan();
  const gate = usePlanGate();
  const [calcOpen, setCalcOpen] = useState(false);
  const [calcCosting, setCalcCosting] = useState<ProductCosting | null>(null);
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [stock, setStock] = useState("");
  const [knownCost, setKnownCost] = useState("");
  const [distributorPrice, setDistributorPrice] = useState("");
  const [publicPrice, setPublicPrice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdProduct, setCreatedProduct] = useState<Product | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting && !calcOpen) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSubmitting, onClose, calcOpen]);

  // La receta solo cuenta si el costo sigue siendo el que calculó.
  const costing =
    calcCosting && Number(knownCost) === calcCosting.productCost ? calcCosting : undefined;
  const productCost = numberValue(knownCost);

  const validateStep = () => {
    setError(null);
    if (step === 1) {
      if (!name.trim()) throw new Error("Escribe el nombre del producto.");
      if (inventoryEnabled && (!Number.isFinite(Number(stock)) || Number(stock) < 0)) {
        throw new Error("El inventario inicial debe ser cero o mayor.");
      }
    }
    if (step === 2) {
      if (!Number.isFinite(Number(knownCost)) || Number(knownCost) < 0) {
        throw new Error("Escribe un costo válido.");
      }
    }
  };

  const goNext = () => {
    try {
      validateStep();
      setStep((current) => Math.min(3, current + 1));
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Revisa la información.");
    }
  };

  const submit = async () => {
    if (isSubmitting) return;
    setError(null);
    const dist = Number(distributorPrice);
    const publicValue = Number(publicPrice);
    if (!Number.isFinite(dist) || dist < 0 || !Number.isFinite(publicValue) || publicValue < 0) {
      setError("Escribe precios válidos para guardar el producto.");
      return;
    }

    const trimmedName = name.trim();
    const slug = trimmedName
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const product: Product = {
      id: slug || `producto-${Date.now()}`,
      name: trimmedName,
      stock: inventoryEnabled ? Math.floor(Number(stock) || 0) : 0,
      cost: productCost,
      distributorPrice: dist,
      publicPrice: publicValue,
      costing,
    };

    try {
      setIsSubmitting(true);
      await onCreate(product, costing);
      setCreatedProduct(product);
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "No se pudo guardar el producto.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (createdProduct) {
    return (
      <ModalFrame onClose={onClose} canClose>
        <ModalSuccessState
          badgeText={createdProduct.costing ? "Costo calculado" : "Catálogo actualizado"}
          title={`¡${createdProduct.name} agregado!`}
          description={
            createdProduct.costing ? (
              <span>
                Grofit calculó el costo de la presentación a partir de un lote de{" "}
                <strong className="font-bold text-text-primary">
                  {createdProduct.costing.yieldQuantity} unidades
                </strong>
                .
              </span>
            ) : !inventoryEnabled ? (
              "Ya lo puedes vender. No lleva inventario: vende sin límite."
            ) : (
              "El producto quedó listo para vender y controlar en inventario."
            )
          }
          details={[
            { label: "Costo del producto", value: formatMXN(createdProduct.cost) },
            { label: "Precio PDV", value: formatMXN(createdProduct.distributorPrice) },
            { label: "Precio público", value: formatMXN(createdProduct.publicPrice) },
          ]}
          onDone={onClose}
          actionText="Listo"
        />
      </ModalFrame>
    );
  }

  return (
    <ModalFrame onClose={onClose} canClose={!isSubmitting}>
      <div className="border-b border-border px-5 pb-4 pt-5 sm:px-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[20px] font-bold leading-tight text-text-primary">
              {step === 1 && "Nuevo producto"}
              {step === 2 && "Define su costo"}
              {step === 3 && "Precios de venta"}
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-text-muted">
              {step === 1 && "Empieza por lo que vendes y cuánto tienes disponible."}
              {step === 2 && "Lo que te cuesta hacer una presentación."}
              {step === 3 && "Revisa el costo y decide cuánto cobrarás en cada canal."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-md text-text-muted transition hover:bg-muted hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-50"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2" aria-label={`Paso ${step} de 3`}>
          {[1, 2, 3].map((position) => (
            <div
              key={position}
              className={`h-1 rounded-full transition-colors ${position <= step ? "bg-primary" : "bg-border"}`}
            />
          ))}
        </div>
      </div>

      <div className="max-h-[calc(100dvh-13rem)] overflow-y-auto px-5 py-5 sm:max-h-[68vh] sm:px-6">
        {error && (
          <div
            className="mb-4 flex items-start gap-2 rounded-md bg-red-50 px-3.5 py-3 text-[13px] leading-relaxed text-danger"
            role="alert"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <Field label="Nombre del producto">
              <input
                autoFocus
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ej. Paquete de pan pita"
                className="form-input"
              />
            </Field>
            {inventoryEnabled && (
              <Field
                label="Inventario inicial"
                hint="Cuántas presentaciones tienes listas para vender."
              >
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  step="1"
                  value={stock}
                  onChange={(event) => setStock(event.target.value)}
                  placeholder="0"
                  className="form-input"
                />
              </Field>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div>
              <p className="text-[15px] font-bold text-text-primary">
                ¿Cuánto te cuesta una presentación?
              </p>
              <p className="mt-1 max-w-[62ch] text-[13px] leading-relaxed text-text-muted">
                Una presentación es exactamente lo que entregas al cliente, por ejemplo un paquete
                de 6 pitas.
              </p>
            </div>
            <div className="max-w-sm">
              <Field label="Costo por presentación">
                <MoneyInput value={knownCost} onChange={setKnownCost} placeholder="19.26" />
              </Field>
            </div>
            <button
              type="button"
              onClick={() => (canAdd.recipe ? setCalcOpen(true) : gate.open("recipe"))}
              className="inline-flex min-h-11 items-center gap-2 text-[14px] font-bold text-accent-text hover:underline"
            >
              <Calculator className="h-4 w-4" />
              {costing ? "Ver cómo se calculó" : "¿No lo sabes? Calcúlalo conmigo"}
              {!canAdd.recipe && (
                <span className="rounded-sm bg-text-primary px-1.5 py-0.5 text-[10px] font-extrabold tracking-[0.04em] text-surface">
                  PRO
                </span>
              )}
            </button>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-4 rounded-lg bg-surface-2 px-4 py-4">
              <div>
                <p className="text-[12px] font-semibold text-text-secondary">
                  Costo por presentación
                </p>
                <p className="mt-0.5 text-[24px] font-extrabold tabular-nums text-text-primary">
                  {formatMXN(productCost)}
                </p>
              </div>
              {costing && (
                <div className="flex items-center gap-2 text-right text-[12px] font-semibold text-text-secondary">
                  <Calculator className="h-4 w-4" />
                  Calculado con tu receta
                </div>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <PriceField
                label="Precio para punto de venta"
                value={distributorPrice}
                onChange={setDistributorPrice}
                cost={productCost}
              />
              <PriceField
                label="Precio público"
                value={publicPrice}
                onChange={setPublicPrice}
                cost={productCost}
              />
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-border bg-surface px-5 py-4 sm:px-6">
        {step > 1 ? (
          <button
            type="button"
            onClick={() => {
              setError(null);
              setStep((current) => current - 1);
            }}
            disabled={isSubmitting}
            className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-md px-3 text-[13px] font-bold text-text-secondary transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Regresar
          </button>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className="h-11 cursor-pointer rounded-md px-3 text-[13px] font-bold text-text-secondary transition hover:bg-muted"
          >
            Cancelar
          </button>
        )}

        {step < 3 ? (
          <button
            type="button"
            onClick={goNext}
            className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-md bg-primary px-5 text-[13px] font-bold text-white transition hover:bg-primary/85 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20"
          >
            Continuar
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={submit}
            disabled={isSubmitting}
            className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-md bg-primary px-5 text-[13px] font-bold text-white transition hover:bg-primary/85 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Guardando..." : "Guardar producto"}
            {!isSubmitting && <Check className="h-4 w-4" />}
          </button>
        )}
      </div>
      {calcOpen && (
        <CostCalculator
          productName={name.trim() || "Nuevo producto"}
          initial={calcCosting ?? undefined}
          onClose={() => setCalcOpen(false)}
          onUse={(c) => {
            setCalcCosting(c);
            setKnownCost(String(c.productCost));
            setCalcOpen(false);
          }}
        />
      )}
    </ModalFrame>
  );
}

function ModalFrame({
  children,
  onClose,
  canClose,
  wide = false,
}: {
  children: React.ReactNode;
  onClose: () => void;
  canClose: boolean;
  wide?: boolean;
}) {
  // Mismo marco que el Modal de Grofit; el contenido trae su propio encabezado.
  return (
    <DialogPrimitive.Root open onOpenChange={(next) => !next && canClose && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="modal-overlay fixed inset-0 z-50 bg-text-primary/50" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onPointerDownOutside={(e) => !canClose && e.preventDefault()}
          onEscapeKeyDown={(e) => !canClose && e.preventDefault()}
          className={`modal-content fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] w-full overflow-y-auto rounded-t-lg border-t-2 border-text-primary bg-surface outline-none md:inset-x-auto md:bottom-auto md:left-1/2 md:top-1/2 md:max-h-[85dvh] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-lg md:border-2 ${
            wide ? "md:max-w-[900px]" : "md:max-w-[560px]"
          }`}
        >
          <DialogPrimitive.Title className="sr-only">Crear producto</DialogPrimitive.Title>
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="block text-[12px] font-bold text-text-secondary">{label}</span>
      {hint && (
        <span className="mt-0.5 block text-[11px] leading-relaxed text-text-muted">{hint}</span>
      )}
      <span className="mt-1.5 block">{children}</span>
    </label>
  );
}

function MoneyInput({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <span className="relative block">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[14px] font-bold text-text-muted">
        $
      </span>
      <input
        type="number"
        inputMode="decimal"
        min="0"
        step="0.01"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="form-input pl-8 tabular-nums"
      />
    </span>
  );
}

function PriceField({
  label,
  value,
  onChange,
  cost,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  cost: number;
}) {
  const price = numberValue(value);
  const margin = marginFor(price, cost);
  return (
    <div>
      <Field label={label}>
        <MoneyInput value={value} onChange={onChange} placeholder="0.00" />
      </Field>
      {price > 0 && (
        <p className={`mt-2 text-[12px] ${price < cost ? "text-danger" : "text-text-muted"}`}>
          {price < cost
            ? `Está ${formatMXN(cost - price)} por debajo del costo.`
            : `${formatMXN(price - cost)} de ganancia · ${margin.toFixed(0)}% de margen`}
        </p>
      )}
    </div>
  );
}
