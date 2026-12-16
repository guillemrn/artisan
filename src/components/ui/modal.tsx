import * as DialogPrimitive from "@radix-ui/react-dialog";
import { XIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type ModalProps = {
  open: boolean;
  onClose: () => void;
  /** Título visible y nombre accesible del modal. */
  title: ReactNode;
  /** Una línea de apoyo bajo el título (opcional). */
  description?: ReactNode;
  children: ReactNode;
  /** Acciones al pie (botones). Se quedan fijas abajo si el contenido es largo. */
  footer?: ReactNode;
  /** Ancho en escritorio. */
  size?: "sm" | "md" | "lg";
  /** Ocultar el título visualmente (sigue para lectores de pantalla). */
  hideTitle?: boolean;
  /** Impide cerrar tocando fuera o con Escape (por ejemplo, mientras se guarda). */
  dismissible?: boolean;
  className?: string;
};

const widths = { sm: "md:max-w-[400px]", md: "md:max-w-[480px]", lg: "md:max-w-[640px]" };

/**
 * Modal único de Grofit: hoja inferior en celular y diálogo centrado en escritorio.
 * Radix se encarga del foco, Escape, tocar fuera y los atributos de accesibilidad.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
  hideTitle = false,
  dismissible = true,
  className,
}: ModalProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => !next && dismissible && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="modal-overlay fixed inset-0 z-50 bg-text-primary/50" />
        <DialogPrimitive.Content
          {...(description ? {} : { "aria-describedby": undefined })}
          onPointerDownOutside={(e) => !dismissible && e.preventDefault()}
          onEscapeKeyDown={(e) => !dismissible && e.preventDefault()}
          className={cn(
            "modal-content fixed z-50 flex max-h-[92dvh] w-full flex-col bg-surface text-text-primary outline-none",
            // Celular: hoja que sube desde abajo
            "inset-x-0 bottom-0 rounded-t-lg border-t-2 border-text-primary",
            // Escritorio: diálogo centrado
            "md:inset-x-auto md:bottom-auto md:left-1/2 md:top-1/2 md:max-h-[85dvh] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-lg md:border-2",
            widths[size],
            className,
          )}
        >
          <div className="flex items-start gap-3 px-5 pt-5 pb-3 md:px-6 md:pt-6">
            <div className={cn("min-w-0 flex-1", hideTitle && "sr-only")}>
              <DialogPrimitive.Title className="font-display text-[20px] font-black leading-tight tracking-[-0.01em]">
                {title}
              </DialogPrimitive.Title>
              {description ? (
                <DialogPrimitive.Description className="mt-1 text-[14px] leading-snug text-text-secondary">
                  {description}
                </DialogPrimitive.Description>
              ) : null}
            </div>
            {dismissible ? (
              <DialogPrimitive.Close
                aria-label="Cerrar"
                className="-mr-2 -mt-1 ml-auto grid h-11 w-11 shrink-0 place-items-center rounded-md text-text-secondary transition hover:bg-surface-2 hover:text-text-primary"
              >
                <XIcon className="h-5 w-5" weight="bold" />
              </DialogPrimitive.Close>
            ) : null}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-2 pb-5 md:px-6 md:pb-6">{children}</div>
          {footer ? (
            <div className="flex flex-col-reverse gap-2 border-t border-border px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:flex-row sm:justify-end md:px-6 md:pb-4">
              {footer}
            </div>
          ) : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
