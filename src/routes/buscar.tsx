import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Page } from "@/components/ui/page";
import { useSaleDrawer } from "@/components/sales/SaleDrawer";
import { useMemo, useState } from "react";
import { Package, Receipt, Search, Store, User } from "lucide-react";
import { useArtisan } from "@/lib/artisan-store";
import { formatMXN, tracksStock } from "@/lib/artisan-data";
import { DataLoadError, DataLoadSkeleton } from "@/components/artisan/DataLoadState";

type SearchParams = { q?: string };

export const Route = createFileRoute("/buscar")({
  validateSearch: (search: Record<string, unknown>): SearchParams => ({
    q: typeof search.q === "string" ? search.q : "",
  }),
  head: () => ({
    meta: [{ title: "Buscar — Grofit" }],
  }),
  component: Buscar,
});

function Buscar() {
  const navigate = useNavigate();
  const { q = "" } = Route.useSearch();
  const { sales, clients, products, isLoading, loadError } = useArtisan();
  const saleDrawer = useSaleDrawer();
  const [inputVal, setInputVal] = useState(q);
  const query = (inputVal || q).trim().toLowerCase();

  const handleInputChange = (val: string) => {
    setInputVal(val);
    navigate({ to: "/buscar", search: { q: val } });
  };

  const results = useMemo(() => {
    if (!query) {
      return { sales: [], clients: [], products: [] };
    }

    const matchedSales = sales.filter(
      (s) =>
        s.clientName.toLowerCase().includes(query) ||
        s.items.some((i) => i.productName.toLowerCase().includes(query)),
    );

    const matchedClients = clients.filter((c) => c.name.toLowerCase().includes(query));

    const matchedProducts = products.filter((p) => p.name.toLowerCase().includes(query));

    return {
      sales: matchedSales.slice(0, 10),
      clients: matchedClients.slice(0, 10),
      products: matchedProducts.slice(0, 10),
    };
  }, [sales, clients, products, query]);

  const total = results.sales.length + results.clients.length + results.products.length;

  if (loadError) {
    return <DataLoadError message={loadError} />;
  }

  if (isLoading) {
    return <DataLoadSkeleton variant="list" title="Preparando búsqueda" />;
  }

  return (
    <Page>
      <div className="flex items-center gap-3">
        <Search className="h-6 w-6 text-primary shrink-0" />
        <div>
          <h1 className="text-[22px] font-bold text-text-primary">Buscar</h1>
          <p className="text-[13px] text-text-muted">
            Encuentra ventas, clientes o productos al instante.
          </p>
        </div>
      </div>

      {/* Input de búsqueda directa */}
      <div className="relative mt-4">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-text-muted" />
        <input
          type="text"
          value={inputVal}
          onChange={(e) => handleInputChange(e.target.value)}
          placeholder="Escribe para buscar ventas, clientes o productos..."
          className="w-full h-11 pl-10 pr-4 rounded-xl border border-border bg-white outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10 text-[14px]"
          autoFocus
        />
      </div>

      {!query && (
        <div className="mt-10 flex flex-col items-center gap-3 text-text-muted">
          <Search className="h-10 w-10 opacity-30" />
          <p className="text-[14px]">Usa la búsqueda del encabezado</p>
        </div>
      )}

      {query && total === 0 && (
        <div className="mt-10 flex flex-col items-center gap-3 text-text-muted">
          <Search className="h-10 w-10 opacity-30" />
          <p className="text-[14px]">Sin resultados para &ldquo;{q}&rdquo;</p>
        </div>
      )}

      {results.sales.length > 0 && (
        <section className="mt-8">
          <h2 className="text-[13px] font-bold uppercase tracking-wide text-text-muted">Ventas</h2>
          <ul className="mt-3 grid gap-2">
            {results.sales.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() =>
                    saleDrawer?.openSale(
                      s.id,
                      results.sales.map((x) => x.id),
                    )
                  }
                  className="flex w-full items-center gap-3 rounded-2xl border border-border bg-white px-4 py-3 text-left transition hover:border-primary/40"
                >
                  <Receipt className="h-5 w-5 text-primary shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="truncate text-[14px] font-semibold">{s.clientName}</p>
                    <p className="truncate text-[12px] text-text-muted">
                      {s.items.map((i) => i.productName).join(" · ")}
                    </p>
                  </div>
                  <span className="text-[14px] font-bold shrink-0">{formatMXN(s.total)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {results.clients.length > 0 && (
        <section className="mt-8">
          <h2 className="text-[13px] font-bold uppercase tracking-wide text-text-muted">
            Clientes
          </h2>
          <ul className="mt-3 grid gap-2 md:grid-cols-2">
            {results.clients.map((c) => (
              <li key={c.id}>
                <Link
                  to="/clientes"
                  className="flex items-center gap-3 rounded-2xl border border-border bg-white px-4 py-3 transition hover:border-primary/40"
                >
                  <div
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
                      c.channel === "PDV"
                        ? "bg-primary-light text-primary"
                        : "bg-[#FBF0E8] text-[#C9784A]"
                    }`}
                  >
                    {c.channel === "PDV" ? (
                      <Store className="h-4 w-4" />
                    ) : (
                      <User className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold">{c.name}</p>
                    <p className="text-[12px] text-text-muted">{c.channel}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {results.products.length > 0 && (
        <section className="mt-8 pb-8">
          <h2 className="text-[13px] font-bold uppercase tracking-wide text-text-muted">
            Productos
          </h2>
          <ul className="mt-3 grid gap-2 md:grid-cols-2">
            {results.products.map((p) => (
              <li key={p.id}>
                <Link
                  to="/productos/$productId"
                  params={{ productId: p.id }}
                  className="flex items-center gap-3 rounded-2xl border border-border bg-white px-4 py-3 transition hover:border-primary/40"
                >
                  <Package className="h-5 w-5 text-primary shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="truncate text-[14px] font-semibold">{p.name}</p>
                    <p className="text-[12px] text-text-muted">
                      {tracksStock(p) ? `Quedan ${p.stock}` : "Venta libre"}
                    </p>
                  </div>
                  <span className="text-[14px] font-bold shrink-0">{formatMXN(p.publicPrice)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Page>
  );
}
