import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSaleDrawer } from "@/components/sales/SaleDrawer";
import { useArtisan } from "@/lib/artisan-store";
import { formatMXN, type Sale } from "@/lib/artisan-data";
import { lastSaleLabel, saleItemsSummary, saleStatus } from "@/lib/sale-display";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  TrendingUp,
  Package,
  Banknote,
  Calendar,
  Receipt,
  AlertCircle,
} from "lucide-react";
import { useMemo, useState } from "react";
import { DataLoadError, DataLoadSkeleton } from "@/components/artisan/DataLoadState";

const PAGE = 20;

/** Productos de la nota; si solo hubo cambios, lo dice en vez de quedar vacío. */
function itemsText(sale: Sale) {
  const { sold, changes } = saleItemsSummary(sale);
  if (sold && changes) return `${sold} · Cambio: ${changes}`;
  if (sold) return sold;
  return changes ? `Solo cambio: ${changes}` : "Sin productos";
}

export const Route = createFileRoute("/clientes_/$clientId")({
  head: () => ({ meta: [{ title: "Detalle Cliente — Grofit" }] }),
  component: ClientDetail,
});

function ClientDetail() {
  const { clientId } = Route.useParams();
  const { clients, sales, isLoading, loadError } = useArtisan();
  const saleDrawer = useSaleDrawer();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<"all" | "month">("all");
  const [visible, setVisible] = useState(PAGE);

  const client = clients.find((c) => c.id === clientId);

  const clientSales = useMemo(() => {
    return sales
      .filter((s) => s.clientId === clientId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [sales, clientId]);

  const stats = useMemo(() => {
    let totalSales = 0;
    let totalCost = 0;
    let totalProfit = 0;
    let totalDebt = 0;
    const productCounts: Record<string, { name: string; qty: number }> = {};

    clientSales.forEach((s) => {
      totalSales += s.total;
      totalCost += s.cost;
      totalProfit += s.profit;

      if (s.status === "Pendiente") {
        totalDebt += s.total;
      }

      s.items.forEach((item) => {
        if (!productCounts[item.productId]) {
          productCounts[item.productId] = { name: item.productName, qty: 0 };
        }
        productCounts[item.productId].qty += item.qty;
      });
    });

    let topProduct = { name: "Ninguno", qty: 0 };
    for (const p in productCounts) {
      if (productCounts[p].qty > topProduct.qty) {
        topProduct = productCounts[p];
      }
    }

    return {
      totalSales,
      totalProfit,
      totalDebt,
      topProduct,
      count: clientSales.length,
    };
  }, [clientSales]);

  const filteredSales = useMemo(() => {
    if (filter === "all") return clientSales;
    const oneMonthAgo = new Date();
    oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
    return clientSales.filter((s) => new Date(s.createdAt) >= oneMonthAgo);
  }, [clientSales, filter]);

  const shownSales = filteredSales.slice(0, visible);
  const shownIds = shownSales.map((x) => x.id);

  const formatDate = (isoStr: string) => {
    const d = new Date(isoStr);
    return d.toLocaleDateString("es-MX", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatJustDate = (isoStr: string) => {
    const d = new Date(isoStr);
    return d.toLocaleDateString("es-MX", { day: "2-digit", month: "2-digit", year: "numeric" });
  };

  if (loadError) {
    return <DataLoadError message={loadError} />;
  }

  if (isLoading) {
    return <DataLoadSkeleton variant="detail" title="Cargando cliente" />;
  }

  if (!client) {
    return (
      <div className="page-shell flex flex-col items-center justify-center h-[50vh]">
        <p className="text-text-muted mb-4">Cliente no encontrado</p>
        <button
          onClick={() => navigate({ to: "/clientes" })}
          className="text-primary font-bold hover:underline"
        >
          Volver a clientes
        </button>
      </div>
    );
  }

  return (
    <div className="page-shell md:px-0 md:pt-8">
      <div className="flex items-center gap-3 mb-6">
        <Link
          to="/clientes"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm border border-border text-text-muted transition hover:text-primary hover:-translate-x-0.5"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="min-w-0">
          <h1 className="text-[24px] font-bold leading-tight text-text-primary truncate">
            {client.name}
          </h1>
          <div className="flex items-center gap-2 mt-0.5">
            <span
              className={`rounded-full text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 ${client.channel === "PDV" ? "bg-primary-light text-primary" : "bg-[#FBF0E8] text-[#C9784A]"}`}
            >
              {client.channel === "PDV" ? "Tienda" : "Cliente final"}
            </span>
            <span className="text-[12px] text-text-muted flex items-center gap-1 whitespace-nowrap">
              <Calendar className="h-3 w-3" />{" "}
              {clientSales.length
                ? `Última venta: ${lastSaleLabel(clientSales[0].createdAt)}`
                : "Sin ventas todavía"}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-8">
        <div className="rounded-2xl border border-black/[0.05] bg-white p-4.5 shadow-[0_1px_3px_rgba(0,0,0,0.02),0_8px_24px_-4px_rgba(15,23,42,0.03)]">
          <div className="mb-1.5 flex items-center gap-1.5 text-primary">
            <Banknote className="h-3.5 w-3.5" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
              Te ha comprado
            </span>
          </div>
          <p className="text-[22px] font-extrabold leading-tight text-text-primary font-display">
            {formatMXN(stats.totalSales)}
          </p>
          <p className="text-[12px] text-text-muted font-medium mt-1">
            {stats.count} {stats.count === 1 ? "venta" : "ventas"}
          </p>
        </div>

        <div className="rounded-2xl border border-black/[0.05] bg-white p-4.5 shadow-[0_1px_3px_rgba(0,0,0,0.02),0_8px_24px_-4px_rgba(15,23,42,0.03)] relative overflow-hidden">
          <div className="mb-1.5 flex items-center gap-1.5 text-emerald-600">
            <TrendingUp className="h-3.5 w-3.5" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
              Ganancia
            </span>
          </div>
          <p className="text-[22px] font-extrabold leading-tight text-text-primary font-display">
            {formatMXN(stats.totalProfit)}
          </p>
          <p className="text-[12px] text-text-muted font-medium mt-1 truncate">
            Lo que te dejó, ya sin el costo
          </p>
        </div>

        <div className="rounded-2xl border border-black/[0.05] bg-white p-4.5 shadow-[0_1px_3px_rgba(0,0,0,0.02),0_8px_24px_-4px_rgba(15,23,42,0.03)]">
          <div className="mb-1.5 flex items-center gap-1.5 text-[#C9784A]">
            <Package className="h-3.5 w-3.5" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
              Lo que más te compra
            </span>
          </div>
          <p className="text-[18px] font-extrabold leading-tight text-text-primary font-display truncate">
            {stats.topProduct.name}
          </p>
          <p className="text-[12px] text-text-muted font-medium mt-1">
            {stats.topProduct.qty} unidades
          </p>
        </div>

        <div className="rounded-2xl border border-black/[0.05] bg-white p-4.5 shadow-[0_1px_3px_rgba(0,0,0,0.02),0_8px_24px_-4px_rgba(15,23,42,0.03)]">
          <div className="mb-1.5 flex items-center gap-1.5 text-amber-600">
            <AlertCircle className="h-3.5 w-3.5" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
              Te debe
            </span>
          </div>
          <p
            className={`text-[22px] font-extrabold leading-tight font-display ${stats.totalDebt > 0 ? "text-amber-600" : "text-text-primary"}`}
          >
            {formatMXN(stats.totalDebt)}
          </p>
          <p className="text-[12px] text-text-muted font-medium mt-1">
            {stats.totalDebt > 0 ? "Por cobrar" : "No te debe nada"}
          </p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <h2 className="text-[18px] font-bold text-text-primary flex items-center gap-2">
          <Receipt className="h-5 w-5 text-text-muted" /> Sus ventas
        </h2>
        <div className="flex items-center gap-2 p-1 bg-gray-100 rounded-lg w-fit">
          <button
            onClick={() => {
              setFilter("all");
              setVisible(PAGE);
            }}
            className={`px-3 py-1.5 rounded-md text-[13px] font-medium transition ${filter === "all" ? "bg-white shadow-sm text-text-primary" : "text-text-muted hover:text-text-primary"}`}
          >
            Todo
          </button>
          <button
            onClick={() => {
              setFilter("month");
              setVisible(PAGE);
            }}
            className={`px-3 py-1.5 rounded-md text-[13px] font-medium transition ${filter === "month" ? "bg-white shadow-sm text-text-primary" : "text-text-muted hover:text-text-primary"}`}
          >
            Último mes
          </button>
        </div>
      </div>

      {filteredSales.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center bg-white/50">
          <Receipt className="mx-auto h-8 w-8 text-text-muted opacity-50 mb-3" />
          <p className="text-text-muted font-medium">
            No hay tickets registrados para este periodo.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile View: Cards */}
          <ul className="grid gap-3 md:hidden">
            {shownSales.map((sale) => (
              <li key={sale.id}>
                <div className="rounded-2xl border border-border bg-white p-4 shadow-sm flex flex-col gap-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-bold text-text-primary">
                        #{sale.id.startsWith("s") ? sale.id.toUpperCase() : sale.id}
                      </p>
                      <p className="text-[13px] text-text-muted flex items-center gap-1 mt-0.5">
                        <Calendar className="h-3 w-3" /> {formatDate(sale.createdAt)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-primary">{formatMXN(sale.total)}</p>
                      <Badge tone={saleStatus(sale).tone} className="mt-1">
                        {saleStatus(sale).label}
                      </Badge>
                    </div>
                  </div>

                  <p className="truncate text-[13px] text-text-secondary">{itemsText(sale)}</p>
                  <div className="pt-2 border-t border-border flex gap-2">
                    <button
                      type="button"
                      onClick={() => saleDrawer?.openSale(sale.id, shownIds)}
                      className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-border bg-muted text-text-secondary text-[13px] font-semibold py-2 transition hover:bg-border"
                    >
                      <Receipt className="h-4 w-4" /> Ver Ticket
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          {/* Desktop View: Table */}
          <div className="hidden md:block overflow-hidden bg-white border border-border rounded-2xl shadow-sm">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-gray-50 border-b border-border text-text-muted text-[11px] font-bold uppercase tracking-wider">
                  <th className="py-3.5 px-4">Ticket</th>
                  <th className="py-3.5 px-4">Fecha</th>
                  <th className="py-3.5 px-4">Productos</th>
                  <th className="py-3.5 px-4">Pago</th>
                  <th className="py-3.5 px-4">Estado</th>
                  <th className="py-3.5 px-4 text-right">Total</th>
                  <th className="py-3.5 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {shownSales.map((s) => (
                  <tr key={s.id} className="hover:bg-gray-50/50 transition">
                    <td className="py-3.5 px-4 font-bold text-text-primary">
                      #{s.id.startsWith("s") ? s.id.toUpperCase() : s.id}
                    </td>
                    <td className="py-3.5 px-4 text-text-muted">
                      <div className="font-semibold text-text-primary">
                        {formatJustDate(s.createdAt)}
                      </div>
                      <div className="text-[11px] opacity-75">
                        {new Date(s.createdAt).toLocaleTimeString("es-MX", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 max-w-[220px]">
                      <p className="truncate text-[12px] leading-tight" title={itemsText(s)}>
                        {itemsText(s)}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-text-secondary font-medium">{s.payment}</td>
                    <td className="py-3.5 px-4">
                      <Badge tone={saleStatus(s).tone}>{saleStatus(s).label}</Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <p className="font-bold text-primary">{formatMXN(s.total)}</p>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => saleDrawer?.openSale(s.id, shownIds)}
                        className="inline-flex items-center gap-1.5 text-primary hover:underline font-semibold"
                      >
                        Ver
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filteredSales.length > visible && (
            <div className="mt-5 flex flex-col items-center gap-2">
              <p className="text-[13px] text-text-muted">
                Ves {visible} de {filteredSales.length}
              </p>
              <button
                type="button"
                onClick={() => setVisible((v) => v + PAGE)}
                className="h-11 rounded-md border border-border bg-surface px-4 text-[14px] font-semibold transition hover:border-text-primary"
              >
                Ver {Math.min(PAGE, filteredSales.length - visible)} más
              </button>
            </div>
          )}
          <div className="h-24" aria-hidden />
        </>
      )}
    </div>
  );
}
