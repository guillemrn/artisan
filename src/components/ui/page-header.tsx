import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { CaretLeftIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";

/** Tamaño único del título de cada vista. Úsalo si una vista necesita armar su propio encabezado. */
export const PAGE_TITLE =
  "font-display text-[30px] font-black leading-[1.05] tracking-[-0.02em] text-text-primary md:text-[36px]";

/**
 * Encabezado de vista: mismo título, subtítulo y acciones en toda la app.
 * - eyebrow: línea chica arriba (fecha y saludo en Inicio).
 * - back: enlace "‹ Clientes" arriba del título, para vistas de detalle.
 * - actions: botones o filtros a la derecha; en celular bajan solos.
 */
export function PageHeader({
  title,
  subtitle,
  eyebrow,
  back,
  actions,
  className,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  eyebrow?: ReactNode;
  back?: { to: string; label: string };
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={clsx("flex flex-col gap-3", className)}>
      {back && (
        <Link
          to={back.to}
          className="-mb-1 inline-flex h-9 w-fit items-center gap-1 text-[14px] font-bold text-accent-text hover:underline"
        >
          <CaretLeftIcon className="h-4 w-4" weight="bold" /> {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="min-w-0">
          {eyebrow && (
            <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-text-muted">
              {eyebrow}
            </p>
          )}
          <h1 className={PAGE_TITLE}>{title}</h1>
          {subtitle && <p className="mt-2 text-[15px] text-text-secondary">{subtitle}</p>}
        </div>
        {actions && (
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
            {actions}
          </div>
        )}
      </div>
    </header>
  );
}
