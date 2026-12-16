import type { Sale, SaleItem } from "./artisan-data";

/** Qué pasa con las piezas que no se vendieron al liquidar una nota. */
export type UnsoldAction = "restock" | "merma";

export type Settlement = {
  items: SaleItem[];
  total: number;
  cost: number;
  profit: number;
  soldPieces: number;
  unsoldPieces: number;
  /** Piezas que regresan al inventario, por producto (solo con "restock"). */
  restock: Record<string, number>;
};

/**
 * Misma cuenta que hace `settle_sale` en Supabase, para la vista previa del modal
 * y para el modo demo. `sold` trae cuántas se vendieron por producto; los que no
 * aparecen se cobran completos.
 */
export function computeSettlement(
  sale: Pick<Sale, "items" | "payment">,
  sold: Record<string, number>,
  unsoldAction: UnsoldAction,
): Settlement {
  let total = 0;
  let cost = 0;
  let soldPieces = 0;
  let unsoldPieces = 0;
  const restock: Record<string, number> = {};

  const items = sale.items.map((item) => {
    const original = item.qty;
    const requested = sold[item.productId];
    const qty = Math.min(original, Math.max(0, Math.round(requested ?? original)));
    const unsold = original - qty;
    let returnQty = item.returnQty ?? 0;

    if (unsold > 0) {
      unsoldPieces += unsold;
      if (unsoldAction === "restock") restock[item.productId] = unsold;
      else returnQty += unsold;
    }

    if (sale.payment !== "Cortesía") total += qty * item.unitPrice;
    cost += qty * item.cost;
    soldPieces += qty;

    return { ...item, qty, returnQty };
  });

  return { items, total, cost, profit: total - cost, soldPieces, unsoldPieces, restock };
}
