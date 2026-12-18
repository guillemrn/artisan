import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/core/auth/auth-context";
import { supabase } from "@/core/supabase/client";
import {
  getEntitlements,
  PLANS_LAUNCH_AT,
  TRIAL_DAYS,
  type Entitlements,
  type Subscription,
} from "@/lib/plans";

const PREVIEW_KEY = "grofit_plan_preview";
type Preview = "trial" | "free" | "pro";

/**
 * Solo en desarrollo: ?plan_preview=trial|free|pro simula cómo se verá la app después
 * del lanzamiento. ?plan_preview=off lo quita.
 */
function readPreview(): Preview | null {
  if (!import.meta.env.DEV || typeof window === "undefined") return null;
  try {
    const q = new URLSearchParams(window.location.search).get("plan_preview");
    if (q === "off") window.sessionStorage.removeItem(PREVIEW_KEY);
    else if (q === "trial" || q === "free" || q === "pro")
      window.sessionStorage.setItem(PREVIEW_KEY, q);
    const v = window.sessionStorage.getItem(PREVIEW_KEY);
    return v === "trial" || v === "free" || v === "pro" ? v : null;
  } catch {
    return null;
  }
}

export function usePlan(): Entitlements & { loading: boolean; preview: Preview | null } {
  const { user, isDemo } = useAuth();
  const userId = user?.id;
  const { data, isLoading } = useQuery({
    queryKey: ["subscription", userId],
    enabled: Boolean(userId) && !isDemo,
    staleTime: 60_000,
    queryFn: async (): Promise<Subscription | null> => {
      const { data, error } = await supabase
        .from("subscriptions")
        .select("plan,status,interval,current_period_end,cancel_at_period_end,founder")
        .eq("user_id", userId!)
        .maybeSingle();
      if (error) throw error;
      return (data as Subscription | null) ?? null;
    },
  });

  const preview = readPreview();
  return useMemo(() => {
    const launch = new Date(PLANS_LAUNCH_AT).getTime();
    let now = new Date();
    let subscription = data ?? null;
    let createdAt = user?.created_at ?? null;
    if (preview === "trial") {
      createdAt = null;
      now = new Date(launch + 3 * 86_400_000);
    } else if (preview === "free") {
      createdAt = null;
      now = new Date(launch + (TRIAL_DAYS + 1) * 86_400_000);
    } else if (preview === "pro") {
      now = new Date(launch + (TRIAL_DAYS + 1) * 86_400_000);
      subscription = {
        plan: "pro",
        status: "active",
        interval: "month",
        current_period_end: new Date(now.getTime() + 20 * 86_400_000).toISOString(),
        cancel_at_period_end: false,
        founder: true,
      };
    }
    return {
      ...getEntitlements({ now, userCreatedAt: createdAt, subscription }),
      loading: isLoading,
      preview,
    };
  }, [data, isLoading, user?.created_at, preview]);
}

/** Lugares de precio fundador que quedan (de 50). */
export function useFounderSpots() {
  const { isDemo } = useAuth();
  const { data } = useQuery({
    queryKey: ["founder-spots"],
    enabled: !isDemo,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("founder_spots_left");
      if (error) throw error;
      return typeof data === "number" ? data : null;
    },
  });
  return data ?? null;
}
