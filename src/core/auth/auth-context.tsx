import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/core/supabase/client";
import { clearArtisanCache } from "@/lib/artisan-query-cache";

export const OAUTH_PENDING_KEY = "grofit_oauth_pending";
/** Prueba sin registro: la sesión de demo vive solo en esta pestaña. */
const GUEST_DEMO_KEY = "grofit_guest_demo";

const readGuestDemo = () => {
  try {
    return window.sessionStorage.getItem(GUEST_DEMO_KEY) === "1";
  } catch {
    return false;
  }
};

// ─── Types ────────────────────────────────────────────────────────────────────

type AuthCtx = {
  user: User | null;
  session: Session | null;
  /** true while we're resolving the initial session */
  loading: boolean;
  /** true when env vars are missing and we're running in local demo mode */
  isDemo: boolean;
  /** true while someone tries Grofit without an account (demo data in this browser) */
  isGuestDemo: boolean;
  /** Start the no-signup demo with sample data. */
  startGuestDemo: () => void;
  signInWithGoogle: () => Promise<{ error: Error | null }>;
  /** Guarda datos del negocio en user_metadata (onboarding tras Google o correo). */
  updateProfile: (data: Record<string, string | undefined>) => Promise<{ error: Error | null }>;
  signInWithEmail: (email: string, password: string) => Promise<{ error: any }>;
  signUpWithEmail: (
    email: string,
    password: string,
    metadata?: Record<string, string | undefined>,
  ) => Promise<{ error: Error | null; requiresEmailConfirmation: boolean }>;
  requestPasswordReset: (email: string) => Promise<{ error: Error | null }>;
  updatePassword: (password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
};

// ─── Context ──────────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthCtx | null>(null);

// ─── Provider ─────────────────────────────────────────────────────────────────

const HAS_SUPABASE =
  Boolean(import.meta.env.VITE_SUPABASE_URL) &&
  import.meta.env.VITE_SUPABASE_URL !== "https://placeholder.supabase.co";

/** A synthetic demo user shown when Supabase credentials are not configured */
const DEMO_USER: User = {
  id: "demo-user",
  aud: "authenticated",
  role: "authenticated",
  email: "demo@getgrofit.com",
  email_confirmed_at: new Date().toISOString(),
  phone: "",
  confirmed_at: new Date().toISOString(),
  last_sign_in_at: new Date().toISOString(),
  app_metadata: {},
  user_metadata: {
    full_name: "María (demo)",
    avatar_url: "",
    business_name: "Taller Demo",
  },
  identities: [],
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  is_anonymous: false,
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [guestDemo, setGuestDemo] = useState(readGuestDemo);
  const guestDemoRef = useRef(guestDemo);
  guestDemoRef.current = guestDemo;
  const [user, setUser] = useState<User | null>(guestDemo ? DEMO_USER : null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const activeUserId = useRef<string | null>(null);

  useEffect(() => {
    if (!HAS_SUPABASE) {
      // Demo mode: start NOT logged in so the login screen is visible
      setLoading(false);
      return;
    }

    let isMounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!isMounted) return;
        activeUserId.current = data.session?.user.id ?? null;
        setSession(data.session);
        if (data.session) {
          endGuestDemo();
          setUser(data.session.user);
        } else {
          setUser(guestDemoRef.current ? DEMO_USER : null);
        }
        setLoading(false);
      })
      .catch((err) => {
        console.error("Auth getSession error:", err);
        if (isMounted) setLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (!isMounted) return;
      const nextUserId = newSession?.user.id ?? null;
      if (activeUserId.current && activeUserId.current !== nextUserId) {
        clearArtisanCache(queryClient);
      }
      activeUserId.current = nextUserId;
      setSession(newSession);
      if (newSession) {
        // Una cuenta real reemplaza la prueba sin registro.
        if (guestDemoRef.current) {
          endGuestDemo();
          clearArtisanCache(queryClient);
        }
        setUser(newSession.user);
      } else {
        setUser(guestDemoRef.current ? DEMO_USER : null);
      }
    });

    // Safety timeout in case getSession hangs
    const timer = setTimeout(() => {
      if (isMounted) setLoading(false);
    }, 2000);

    return () => {
      isMounted = false;
      clearTimeout(timer);
      listener.subscription.unsubscribe();
    };
  }, [queryClient]);

  function endGuestDemo() {
    try {
      window.sessionStorage.removeItem(GUEST_DEMO_KEY);
    } catch {
      // sin almacenamiento
    }
    guestDemoRef.current = false;
    setGuestDemo(false);
  }

  const startGuestDemo = () => {
    try {
      window.sessionStorage.setItem(GUEST_DEMO_KEY, "1");
    } catch {
      // sin almacenamiento: la prueba dura mientras la pestaña siga abierta
    }
    clearArtisanCache(queryClient);
    guestDemoRef.current = true;
    setGuestDemo(true);
    setUser(DEMO_USER);
  };

  const signInWithGoogle = async () => {
    if (!HAS_SUPABASE) {
      // Demo mode — skip OAuth and jump straight in
      setUser(DEMO_USER);
      return { error: null };
    }
    // Si Supabase regresa a la landing (URL fuera de su lista), la landing manda al panel.
    try {
      window.sessionStorage.setItem(OAUTH_PENDING_KEY, String(Date.now()));
    } catch {
      // sin almacenamiento: queda el respaldo por parámetros en la URL
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/app` },
    });
    return { error };
  };

  const updateProfile = async (data: Record<string, string | undefined>) => {
    const clean = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined));
    // Sin Supabase o en la prueba sin cuenta, solo se guarda en esta pestaña.
    if (!HAS_SUPABASE || guestDemoRef.current) {
      setUser((current) =>
        current ? { ...current, user_metadata: { ...current.user_metadata, ...clean } } : current,
      );
      return { error: null };
    }
    const { data: result, error } = await supabase.auth.updateUser({ data: clean });
    if (error) return { error };
    setUser(result.user);
    return { error: null };
  };

  const signInWithEmail = async (email: string, password: string) => {
    if (!HAS_SUPABASE) {
      if (email === "demo@getgrofit.com") {
        setUser(DEMO_USER);
        return { error: null };
      }
      return { error: new Error("Credenciales inválidas en modo Demo. Usa: demo@getgrofit.com") };
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) return { error };

    setSession(data.session);
    setUser(data.user);
    return { error: null };
  };

  const signUpWithEmail = async (
    email: string,
    password: string,
    metadata?: Record<string, string | undefined>,
  ) => {
    if (!HAS_SUPABASE) {
      return {
        error: new Error("El registro no está disponible en modo Demo."),
        requiresEmailConfirmation: false,
      };
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: metadata,
        emailRedirectTo: `${window.location.origin}/login`,
      },
    });
    if (error) return { error, requiresEmailConfirmation: false };

    setSession(data.session);
    setUser(data.session?.user ?? null);
    return {
      error: null,
      requiresEmailConfirmation: Boolean(data.user && !data.session),
    };
  };

  const requestPasswordReset = async (email: string) => {
    if (!HAS_SUPABASE) {
      return { error: new Error("La recuperación no está disponible en modo Demo.") };
    }

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    return { error };
  };

  const updatePassword = async (password: string) => {
    if (!HAS_SUPABASE) {
      return { error: new Error("La recuperación no está disponible en modo Demo.") };
    }

    const { error } = await supabase.auth.updateUser({ password });
    return { error };
  };

  const signOut = async () => {
    if (guestDemoRef.current) {
      endGuestDemo();
      clearArtisanCache(queryClient);
      setUser(null);
      return;
    }
    if (!HAS_SUPABASE) {
      clearArtisanCache(queryClient);
      setUser(null);
      return;
    }
    await supabase.auth.signOut();
    clearArtisanCache(queryClient);
    activeUserId.current = null;
    setUser(null);
    setSession(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        isDemo: !HAS_SUPABASE || guestDemo,
        isGuestDemo: guestDemo,
        startGuestDemo,
        signInWithGoogle,
        updateProfile,
        signInWithEmail,
        signUpWithEmail,
        requestPasswordReset,
        updatePassword,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
