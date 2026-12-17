import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  CaretLeftIcon,
  CaretRightIcon,
  CheckIcon,
  CopyIcon,
  DownloadSimpleIcon,
  SpinnerGapIcon,
  WhatsappLogoIcon,
  XIcon,
} from "@phosphor-icons/react";
import { clsx } from "clsx";

import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button-styles";
import { CobrarSheet } from "@/components/sales/CobrarSheet";
import { TicketCard } from "@/components/sales/TicketCard";
import { useTicketBranding } from "@/lib/use-ticket-branding";
import { formatMXNc, type Sale } from "@/lib/artisan-data";
import { useArtisan } from "@/lib/artisan-store";
import { useMediaQuery } from "@/lib/use-media-query";
import { useTicketActions } from "@/lib/use-ticket-actions";
import { isCollectable, saleDates, saleStatus } from "@/lib/sale-display";

type OpenOptions = {
  /** Al cobrar o cancelar, la nota sale de la lista y se muestra la siguiente (Por cobrar). */
  advanceOnSettle?: boolean;
};

type DrawerCtx = {
  /** Abre el panel en `saleId`; `list` define el orden de las flechas. */
  openSale: (saleId: string, list?: string[], options?: OpenOptions) => void;
  activeId: string | null;
};

const SaleDrawerContext = createContext<DrawerCtx | null>(null);

/** Devuelve null fuera del proveedor: las pantallas pueden caer al ticket completo. */
export function useSaleDrawer() {
  return useContext(SaleDrawerContext);
}

export function SaleDrawerProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<string[]>([]);
  // activeId se conserva al cerrar para que el panel salga con su contenido (animación de salida).
  const [activeId, setActiveId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<OpenOptions>({});

  const openSale = useCallback((saleId: string, list?: string[], opts?: OpenOptions) => {
    setIds(list && list.includes(saleId) ? list : [saleId]);
    setActiveId(saleId);
    setOptions(opts ?? {});
    setOpen(true);
  }, []);

  const close = useCallback(() => setOpen(false), []);

  const value = useMemo(
    () => ({ openSale, activeId: open ? activeId : null }),
    [openSale, activeId, open],
  );

  useEffect(() => {
    document.documentElement.classList.toggle("drawer-open", open);
    return () => document.documentElement.classList.remove("drawer-open");
  }, [open]);

  return (
    <SaleDrawerContext.Provider value={value}>
      {children}
      {activeId && (
        <SaleDrawer
          open={open}
          ids={ids}
          activeId={activeId}
          advanceOnSettle={Boolean(options.advanceOnSettle)}
          onNavigate={setActiveId}
          onRemove={(id) => {
            const index = ids.indexOf(id);
            const rest = ids.filter((x) => x !== id);
            setIds(rest);
            if (rest.length) setActiveId(rest[Math.min(index, rest.length - 1)]);
            else setOpen(false);
          }}
          onClose={close}
        />
      )}
    </SaleDrawerContext.Provider>
  );
}

function SaleDrawer({
  open,
  ids,
  activeId,
  advanceOnSettle,
  onNavigate,
  onRemove,
  onClose,
}: {
  open: boolean;
  ids: string[];
  activeId: string;
  advanceOnSettle: boolean;
  onNavigate: (id: string) => void;
  onRemove: (id: string) => void;
  onClose: () => void;
}) {
  const { getSale } = useArtisan();
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const [cobrarSale, setCobrarSale] = useState<Sale | null>(null);

  const sale = getSale(activeId);
  const {
    businessName,
    businessLine,
    phone: businessPhone,
    footer: ticketFooter,
  } = useTicketBranding();
  const actions = useTicketActions(sale, businessName);

  const index = ids.indexOf(activeId);
  const prevId = index > 0 ? ids[index - 1] : null;
  const nextId = index >= 0 && index < ids.length - 1 ? ids[index + 1] : null;

  // Flechas del teclado: ← ↑ anterior, → ↓ siguiente (no mientras se escribe o se cobra).
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (cobrarSale || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if ((e.key === "ArrowLeft" || e.key === "ArrowUp") && prevId) {
        e.preventDefault();
        onNavigate(prevId);
      } else if ((e.key === "ArrowRight" || e.key === "ArrowDown") && nextId) {
        e.preventDefault();
        onNavigate(nextId);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, prevId, nextId, cobrarSale, onNavigate]);

  // Si la venta ya no existe (p. ej. se canceló en otra pantalla), cerramos.
  useEffect(() => {
    if (!sale && open) onClose();
  }, [sale, open, onClose]);

  if (!sale) return null;

  const dates = saleDates(sale);
  const status = saleStatus(sale);
  const pending = isCollectable(sale);

  const iconButton =
    "flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-text-primary transition hover:bg-surface-2 disabled:opacity-30 disabled:hover:bg-transparent";

  const afterSettle = (id: string) => {
    if (advanceOnSettle) onRemove(id);
  };

  return (
    <>
      <DialogPrimitive.Root
        open={open}
        modal={!isDesktop}
        onOpenChange={(open) => {
          if (!open && !cobrarSale) onClose();
        }}
      >
        <DialogPrimitive.Portal>
          {!isDesktop && (
            <DialogPrimitive.Overlay className="modal-overlay fixed inset-0 z-40 bg-text-primary/50" />
          )}
          <DialogPrimitive.Content
            aria-describedby={undefined}
            // En escritorio el panel no bloquea: puedes tocar otra fila y el panel cambia.
            onInteractOutside={(e) => isDesktop && e.preventDefault()}
            onOpenAutoFocus={(e) => isDesktop && e.preventDefault()}
            className={clsx(
              "fixed z-40 flex flex-col bg-surface text-text-primary outline-none",
              isDesktop
                ? "drawer-panel inset-y-0 right-0 w-[440px] border-l-2 border-text-primary shadow-[-16px_0_40px_-24px_rgba(17,17,17,0.35)]"
                : "modal-content inset-x-0 bottom-0 top-12 rounded-t-lg border-t-2 border-text-primary",
            )}
          >
            {/* Encabezado: quién, cuándo, flechas y cerrar */}
            <div className="flex items-start gap-1 border-b border-border px-5 pb-3 pt-4 md:px-6">
              <div className="min-w-0 flex-1 pt-1">
                <DialogPrimitive.Title className="truncate font-display text-[20px] font-black leading-tight">
                  {sale.clientName}
                </DialogPrimitive.Title>
                <p className="text-[14px] text-text-secondary">
                  Nota del {dates.day} · {dates.time}
                </p>
              </div>
              {ids.length > 1 && (
                <div className="flex items-center" aria-label="Cambiar de nota">
                  <button
                    type="button"
                    aria-label="Nota anterior"
                    disabled={!prevId}
                    onClick={() => prevId && onNavigate(prevId)}
                    className={iconButton}
                  >
                    <CaretLeftIcon className="h-5 w-5" weight="bold" />
                  </button>
                  <span className="min-w-[44px] text-center text-[13px] tabular-nums text-text-muted">
                    {index + 1} de {ids.length}
                  </span>
                  <button
                    type="button"
                    aria-label="Nota siguiente"
                    disabled={!nextId}
                    onClick={() => nextId && onNavigate(nextId)}
                    className={iconButton}
                  >
                    <CaretRightIcon className="h-5 w-5" weight="bold" />
                  </button>
                </div>
              )}
              <DialogPrimitive.Close aria-label="Cerrar" className={iconButton}>
                <XIcon className="h-5 w-5" />
              </DialogPrimitive.Close>
            </div>

            {/* Al cambiar de nota, el contenido entra con un fundido corto. */}
            <div key={sale.id} className="drawer-swap flex min-h-0 flex-1 flex-col">
              {/* Resumen */}
              <dl className="grid grid-cols-3 border-b border-border px-5 py-3 md:px-6">
                <div>
                  <dt className="text-[12px] text-text-muted">Total</dt>
                  <dd className="font-display text-[18px] font-bold tabular-nums">
                    {formatMXNc(sale.total)}
                  </dd>
                </div>
                <div className="border-l border-border pl-3">
                  <dt className="text-[12px] text-text-muted">Te dejó</dt>
                  <dd
                    className={clsx(
                      "font-display text-[18px] font-bold tabular-nums",
                      sale.profit < 0 ? "text-danger" : "text-accent-text",
                    )}
                  >
                    {formatMXNc(sale.profit)}
                  </dd>
                </div>
                <div className="border-l border-border pl-3">
                  <dt className="text-[12px] text-text-muted">Estado</dt>
                  <dd className="pt-1">
                    <Badge tone={status.tone}>{status.label}</Badge>
                  </dd>
                </div>
              </dl>

              {/* Ticket */}
              <div className="min-h-0 flex-1 overflow-y-auto bg-surface-2 px-5 py-5 md:px-6">
                <p className="mb-3 text-[12px] font-semibold uppercase tracking-[0.08em]">
                  Así lo ve tu cliente
                </p>
                <TicketCard
                  ref={actions.ref}
                  sale={sale}
                  businessName={businessName}
                  businessLine={businessLine}
                  phone={businessPhone}
                  footer={ticketFooter}
                  className="mx-auto"
                />
              </div>
            </div>

            {/* Acciones */}
            <div className="flex flex-col gap-2 border-t border-border px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 md:px-6 md:pb-4">
              {pending ? (
                <button
                  type="button"
                  onClick={() => setCobrarSale(sale)}
                  className={buttonClass({ variant: "cta", size: "lg", block: true })}
                >
                  Cobrar {formatMXNc(sale.total)}
                </button>
              ) : null}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={actions.sendWhatsApp}
                  disabled={Boolean(actions.busy)}
                  className={
                    pending
                      ? buttonClass({ variant: "secondary" })
                      : buttonClass({ variant: "cta", size: "lg", className: "flex-1" })
                  }
                >
                  {actions.busy === "share" ? (
                    <SpinnerGapIcon className="h-5 w-5 animate-spin" />
                  ) : (
                    <WhatsappLogoIcon className="h-5 w-5" weight="fill" />
                  )}
                  {pending ? "Recordar por WhatsApp" : "Mandar por WhatsApp"}
                </button>
                {pending && <span className="flex-1" />}
                <button
                  type="button"
                  aria-label="Guardar imagen"
                  title="Guardar imagen"
                  onClick={actions.saveImage}
                  disabled={Boolean(actions.busy)}
                  className={iconButton}
                >
                  <DownloadSimpleIcon className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  aria-label="Copiar texto"
                  title="Copiar texto"
                  onClick={actions.copyText}
                  className={iconButton}
                >
                  {actions.feedback === "copied" ? (
                    <CheckIcon className="h-5 w-5 text-success" weight="bold" />
                  ) : (
                    <CopyIcon className="h-5 w-5" />
                  )}
                </button>
              </div>
              <p aria-live="polite" className="min-h-[1em] text-center text-[12px] text-text-muted">
                {actions.feedback === "copied" && "Texto copiado"}
                {actions.feedback === "downloaded" && "Imagen guardada"}
                {actions.feedback === "shared" && "Listo, se compartió"}
              </p>
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      <CobrarSheet
        sale={cobrarSale}
        onClose={() => setCobrarSale(null)}
        onSettled={(s) => afterSettle(s.id)}
        onCancelled={(id) => (advanceOnSettle ? onRemove(id) : onClose())}
      />
    </>
  );
}
