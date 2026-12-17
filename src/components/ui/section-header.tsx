import type { ReactNode } from "react";

/**
 * Encabezado de sección: título fuerte + subtítulo + acción a la derecha.
 * El título va claramente más grande que el contenido para que no se confunda con una fila.
 */
export function SectionHeader({
  title,
  subtitle,
  action,
  as: Tag = "h2",
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  as?: "h2" | "h3";
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <Tag className="font-display text-[19px] font-black leading-tight tracking-[-0.01em] text-text-primary md:text-[21px]">
          {title}
        </Tag>
        {subtitle && <p className="mt-1 text-[14px] text-text-secondary">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

/** Fila de encabezados de columna (TIENDA · PIEZAS · …): separa el título del contenido. */
export function ColumnHeads({
  columns,
  template,
}: {
  columns: { label: string; align?: "left" | "right"; className?: string }[];
  template: string;
}) {
  return (
    <div
      aria-hidden
      className="grid gap-3 border-b border-border pb-2 text-[11px] font-bold uppercase tracking-[0.08em] text-text-muted"
      style={{ gridTemplateColumns: template }}
    >
      {columns.map((c, i) => (
        <span key={i} className={`${c.align === "right" ? "text-right" : ""} ${c.className ?? ""}`}>
          {c.label}
        </span>
      ))}
    </div>
  );
}
