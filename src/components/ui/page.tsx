import type { HTMLAttributes } from "react";
import { clsx } from "clsx";

/**
 * Contenedor de cada vista de la app. Todas las vistas usan el mismo ancho, márgenes
 * y espacio arriba, así nada "brinca" al cambiar de pestaña.
 *
 * - full (por defecto): ocupa todo el ancho disponible. Para listas, tablas y paneles.
 * - form: centrado y más angosto. Solo para formularios largos (Ajustes), donde
 *   los campos a todo lo ancho se leen mal.
 *
 * El margen lateral en escritorio lo pone AppShell (main), por eso aquí es 0 desde md.
 */
export type PageWidth = "full" | "form";

const WIDTHS: Record<PageWidth, string> = {
  full: "",
  form: "mx-auto max-w-5xl",
};

export function Page({
  width = "full",
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { width?: PageWidth }) {
  return (
    <div
      className={clsx("w-full px-6 pb-10 pt-7 md:px-0 md:pt-8", WIDTHS[width], className)}
      {...rest}
    >
      {children}
    </div>
  );
}
