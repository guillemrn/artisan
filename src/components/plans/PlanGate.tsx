import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { CheckIcon } from "@phosphor-icons/react";
import { Modal } from "@/components/ui/modal";
import { buttonClass } from "@/components/ui/button-styles";
import { FREE_LIMITS, PRICES } from "@/lib/plans";
import { useFounderSpots, usePlan } from "@/lib/use-plan";

export type GateKind = "products" | "stores" | "export" | "history" | "returns" | "recipe";

const COPY: Record<GateKind, { title: string; body: string; perks: string[] }> = {
  products: {
    title: `Llegaste a ${FREE_LIMITS.products} productos`,
    body: `En Gratis puedes tener hasta ${FREE_LIMITS.products}. Puedes seguir vendiendo los que ya tienes.`,
    perks: ["Productos y tiendas sin límite", "La calculadora de costo real en cada uno"],
  },
  stores: {
    title: `Llegaste a ${FREE_LIMITS.stores} tiendas`,
    body: `En Gratis puedes tener hasta ${FREE_LIMITS.stores}. Puedes seguir vendiéndoles a las que ya tienes.`,
    perks: ["Tiendas y productos sin límite", "Qué tienda te regresa más producto"],
  },
  export: {
    title: "Exportar a Excel es de Pro",
    body: "Con Pro descargas tus ventas, clientes y productos cuando quieras.",
    perks: ["Exportar a Excel", "Todo tu historial, desde tu primera venta"],
  },
  history: {
    title: "Tu historial completo es de Pro",
    body: `En Gratis ves tus últimos ${FREE_LIMITS.historyDays} días. Tus ventas de antes siguen guardadas.`,
    perks: ["Todo tu historial, desde tu primera venta", "Compara meses y años"],
  },
  recipe: {
    title: "La calculadora en todos tus productos es de Pro",
    body: `En Gratis la usas en ${FREE_LIMITS.calculatorProducts} productos. Puedes seguir escribiendo el costo de los demás a mano.`,
    perks: [
      "Calculadora de costo real en todos tus productos",
      "Tu tiempo y tu empaque, bien contados",
    ],
  },
  returns: {
    title: "Qué tienda te regresa más es de Pro",
    body: "Sabrás a qué tienda le estás dejando de más para ajustar cuánto le dejas.",
    perks: ["Qué tienda te regresa más producto", "Todo tu historial, desde tu primera venta"],
  },
};

type GateCtx = {
  /** Abre la hoja de Pro para ese motivo. */
  open: (kind: GateKind) => void;
  /** true si puede seguir; si no, abre la hoja y regresa false. */
  require: (kind: GateKind) => boolean;
};

const Ctx = createContext<GateCtx | null>(null);

export function PlanGateProvider({ children }: { children: ReactNode }) {
  const [kind, setKind] = useState<GateKind | null>(null);
  const plan = usePlan();

  // La tienda de datos avisa cuando alguien choca con un límite (productos o tiendas).
  useEffect(() => {
    const onLimit = (e: Event) => setKind((e as CustomEvent<GateKind>).detail);
    window.addEventListener("grofit:plan-limit", onLimit);
    return () => window.removeEventListener("grofit:plan-limit", onLimit);
  }, []);

  const require = useCallback(
    (k: GateKind) => {
      if (plan.isPro) return true;
      setKind(k);
      return false;
    },
    [plan.isPro],
  );

  return (
    <Ctx.Provider value={{ open: setKind, require }}>
      {children}
      <GateSheet kind={kind} onClose={() => setKind(null)} />
    </Ctx.Provider>
  );
}

export function usePlanGate(): GateCtx {
  return useContext(Ctx) ?? { open: () => {}, require: () => true };
}

function GateSheet({ kind, onClose }: { kind: GateKind | null; onClose: () => void }) {
  const navigate = useNavigate();
  const spots = useFounderSpots();
  const price = spots === 0 ? PRICES.pro.month : PRICES.founder.month;
  const copy = kind ? COPY[kind] : null;
  return (
    <Modal
      open={Boolean(kind)}
      onClose={onClose}
      title={copy?.title ?? ""}
      description={copy?.body}
      footer={
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              navigate({ to: "/planes" });
            }}
            className={buttonClass({ variant: "cta", size: "lg", block: true })}
          >
            Pasar a Pro · ${price} al mes
          </button>
          <button
            type="button"
            onClick={onClose}
            className={buttonClass({ variant: "ghost", size: "lg", block: true })}
          >
            Ahora no
          </button>
        </div>
      }
    >
      {copy && (
        <div className="rounded-lg bg-surface-2 px-4 py-3.5">
          <p className="mb-2 text-[14px] font-extrabold">Con Pro</p>
          <ul className="flex flex-col gap-2.5">
            {copy.perks.map((perk) => (
              <li key={perk} className="flex gap-2.5 text-[14px] text-text-secondary">
                <CheckIcon
                  className="mt-0.5 h-4 w-4 shrink-0 text-text-primary"
                  weight="bold"
                  aria-hidden
                />
                {perk}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Modal>
  );
}
