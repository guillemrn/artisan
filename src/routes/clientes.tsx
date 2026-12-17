import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { Search, Store, User, Plus, Users, TrendingUp, ChevronRight } from "lucide-react";
import { buttonClass } from "@/components/ui/button-styles";
import { AddClientSheet } from "@/components/artisan/AddClientSheet";
import { useArtisan } from "@/lib/artisan-store";
import { formatMXN } from "@/lib/artisan-data";
import { lastSaleLabel } from "@/lib/sale-display";
import { DataLoadError, DataLoadSkeleton } from "@/components/artisan/DataLoadState";

export const Route = createFileRoute("/clientes")({
  head: () => ({ meta: [{ title: "Clientes — Grofit" }] }),
  component: Clientes,
});

function Clientes() {
  const { clients, sales, addClient, isLoading, loadError } = useArtisan();
  const [q, setQ] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);

  // Compute total sales and delivery counts per client
  const clientStats = useMemo(() => {
    const stats: Record<string, { totalAmount: number; count: number; lastAt: string | null }> = {};
    sales.forEach((s) => {
      if (!stats[s.clientId]) {
        stats[s.clientId] = { totalAmount: 0, count: 0, lastAt: null };
      }
      stats[s.clientId].totalAmount += s.total;
      stats[s.clientId].count += 1;
      // La última venta sale de las ventas reales, no de un texto guardado.
      const last = stats[s.clientId].lastAt;
      if (!last || s.createdAt > last) stats[s.clientId].lastAt = s.createdAt;
    });
    return stats;
  }, [sales]);

  const filtered = clients.filter((c) => c.name.toLowerCase().includes(q.toLowerCase()));

  const pdvCount = clients.filter((c) => c.channel === "PDV").length;
  const publicCount = clients.filter((c) => c.channel === "Público").length;

  if (loadError) {
    return <DataLoadError message={loadError} />;
  }

  if (isLoading) {
    return <DataLoadSkeleton variant="list" title="Cargando clientes" />;
  }

  return (
    <div className="page-shell md:px-0 md:pt-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-black leading-tight text-text-primary">Clientes</h1>
          <p className="mt-1 text-[14px] text-text-muted">
            Las tiendas que te revenden y tus clientes finales.
          </p>
        </div>
        <button
          onClick={() => setShowAddForm(true)}
          className={buttonClass({ variant: "primary", size: "md", className: "shrink-0" })}
        >
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Nuevo cliente</span>
          <span className="sm:hidden">Nuevo</span>
        </button>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-border bg-white p-4 shadow-sm">
          <div className="mb-1 flex items-center gap-1 text-text-muted">
            <Users className="h-3.5 w-3.5" />
            <span className="text-[10px] font-bold uppercase tracking-wide">Todos</span>
          </div>
          <p className="text-[22px] font-bold leading-tight text-text-primary">{clients.length}</p>
        </div>

        <div className="rounded-2xl border border-border bg-white p-4 shadow-sm">
          <div className="mb-1 flex items-center gap-1 text-primary">
            <Store className="h-3.5 w-3.5" />
            <span className="text-[10px] font-bold uppercase tracking-wide">Tiendas</span>
          </div>
          <p className="text-[22px] font-bold leading-tight text-primary">{pdvCount}</p>
        </div>

        <div className="rounded-2xl border border-border bg-white p-4 shadow-sm">
          <div className="mb-1 flex items-center gap-1 text-[#C9784A]">
            <User className="h-3.5 w-3.5" />
            <span className="text-[10px] font-bold uppercase tracking-wide">Cliente final</span>
          </div>
          <p className="text-[22px] font-bold leading-tight text-[#C9784A]">{publicCount}</p>
        </div>
      </div>

      <div className="mt-5 relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar por nombre..."
          className="h-11 w-full rounded-2xl border border-black/[0.06] bg-white pl-10 pr-4 text-[14px] outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10 shadow-2xs"
        />
      </div>

      <ul className="mt-4 grid gap-3.5 pb-24 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((c) => {
          const stats = clientStats[c.id] || { totalAmount: 0, count: 0, lastAt: null };
          return (
            <li key={c.id}>
              <Link
                to="/clientes/$clientId"
                params={{ clientId: c.id }}
                className="group flex items-center justify-between gap-3 rounded-lg border border-border bg-surface p-4 transition hover:border-text-primary hover:bg-surface-2"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${
                      c.channel === "PDV"
                        ? "bg-primary/10 text-primary"
                        : "bg-[#FBF0E8] text-[#C9784A]"
                    }`}
                  >
                    {c.channel === "PDV" ? (
                      <Store className="h-5 w-5" />
                    ) : (
                      <User className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-bold text-text-primary">{c.name}</p>
                    <p className="text-[12px] text-text-muted truncate">
                      {stats.lastAt
                        ? `Última venta: ${lastSaleLabel(stats.lastAt)}`
                        : "Sin ventas todavía"}
                    </p>
                  </div>
                </div>

                <div className="ml-auto text-right shrink-0 flex flex-col items-end gap-1">
                  <span
                    className={`rounded-full text-[10px] font-semibold px-2 py-0.5 ${
                      c.channel === "PDV"
                        ? "bg-primary/10 text-primary"
                        : "bg-[#FBF0E8] text-[#C9784A]"
                    }`}
                  >
                    {c.channel === "PDV" ? "Tienda" : "Cliente final"}
                  </span>
                  {stats.count > 0 && (
                    <p className="text-[12px] font-bold text-primary flex items-center gap-0.5">
                      <TrendingUp className="h-3 w-3" /> {formatMXN(stats.totalAmount)}
                    </p>
                  )}
                </div>
                <ChevronRight
                  aria-hidden
                  className="h-4 w-4 shrink-0 text-text-muted transition group-hover:translate-x-0.5 group-hover:text-text-primary"
                />
              </Link>
            </li>
          );
        })}
      </ul>

      <AddClientSheet
        open={showAddForm}
        onClose={() => setShowAddForm(false)}
        onSave={addClient}
        onCreated={() => {}}
      />
    </div>
  );
}
