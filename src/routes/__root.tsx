import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SaleDrawerProvider } from "@/components/sales/SaleDrawer";
import { PlanGateProvider } from "@/components/plans/PlanGate";
import {
  Outlet,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  Navigate,
  HeadContent,
} from "@tanstack/react-router";
import { useEffect } from "react";

import { ArtisanProvider } from "@/lib/artisan-store";
import { AppShell } from "@/components/artisan/AppShell";
import { AuthProvider, useAuth } from "@/core/auth/auth-context";
import { CookieBanner } from "@/components/legal/CookieBanner";
import { Logo } from "@/components/ui/logo";
import { BusinessSetup } from "@/components/auth/BusinessSetup";

// ─── Error & 404 ──────────────────────────────────────────────────────────────

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-primary">404</h1>
        <p className="mt-2 text-sm text-text-secondary">Página no encontrada.</p>
        <a
          href="/"
          className="mt-6 inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-medium text-white"
        >
          Ir al inicio
        </a>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  useEffect(() => {
    console.error("Root Error boundary caught error:", error);
  }, [error]);
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold">Algo salió mal</h1>
        <button
          onClick={() => {
            router.invalidate();
            reset();
          }}
          className="mt-4 rounded-xl bg-primary px-4 py-2 text-sm text-white"
        >
          Reintentar
        </button>
      </div>
    </div>
  );
}

// ─── Route ────────────────────────────────────────────────────────────────────

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

// ─── Root component ───────────────────────────────────────────────────────────

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <HeadContent />
      <AuthProvider>
        <AuthGate />
      </AuthProvider>
    </QueryClientProvider>
  );
}

/** Renders the login screen or the full app depending on auth state. */
function AuthGate() {
  const { user, session, loading, isDemo } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isAuthenticated = isDemo ? Boolean(user) : Boolean(session?.user);

  if (loading) return <SplashScreen />;

  if (isLegalPath(pathname)) {
    return (
      <>
        <Outlet />
        <CookieBanner />
      </>
    );
  }

  if (pathname === "/reset-password") {
    return (
      <>
        <Outlet />
        <CookieBanner />
      </>
    );
  }

  if (!isAuthenticated) {
    if (pathname === "/" || pathname === "/login") {
      return (
        <>
          <Outlet />
          <CookieBanner />
        </>
      );
    }
    return <Navigate to="/login" replace />;
  }

  if (pathname === "/login") {
    return <Navigate to="/app" replace />;
  }

  if (pathname === "/") {
    return (
      <>
        <Outlet />
        <CookieBanner />
      </>
    );
  }

  // Cuenta nueva (Google o correo) sin negocio todavía: un solo paso antes de la app.
  if (!isDemo && !user?.user_metadata?.business_name) {
    return (
      <>
        <BusinessSetup />
        <CookieBanner />
      </>
    );
  }

  return (
    <ArtisanProvider>
      <PlanGateProvider>
        <SaleDrawerProvider>
          <AppShell>
            <Outlet />
          </AppShell>
        </SaleDrawerProvider>
      </PlanGateProvider>
      <CookieBanner />
    </ArtisanProvider>
  );
}

function isLegalPath(pathname: string) {
  return pathname === "/privacidad" || pathname === "/terminos" || pathname === "/cookies";
}

// ─── Splash screen ────────────────────────────────────────────────────────────

function SplashScreen() {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background gap-4">
      <Logo variant="icon" className="h-16 w-16 animate-pulse" />
      <div className="flex gap-1.5">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="splash-dot h-1.5 w-1.5 rounded-full bg-primary"
            style={{ animationDelay: `${i * 0.15}s` }}
          />
        ))}
      </div>
    </div>
  );
}
