import { useCallback } from "react";
import { useAuth } from "@/core/auth/auth-context";
import { useArtisan } from "@/lib/artisan-store";

/** Tu hora de trabajo: se guarda una vez en tu perfil y la usan todas tus recetas. */
export function useHourlyRate() {
  const { user, updateProfile } = useAuth();
  const { applyHourlyRate } = useArtisan();
  const raw = (user?.user_metadata as Record<string, unknown> | undefined)?.hourly_rate;
  const n = Number(raw);
  const rate = Number.isFinite(n) && n > 0 ? n : null;

  /** Guarda la tarifa y recalcula los productos que cuentan tu tiempo. Regresa cuántos cambiaron. */
  const setRate = useCallback(
    async (next: number) => {
      const { error } = await updateProfile({ hourly_rate: String(next) });
      if (error) throw new Error("No pudimos guardar tu hora. Intenta de nuevo.");
      return applyHourlyRate(next);
    },
    [updateProfile, applyHourlyRate],
  );

  return { rate, setRate };
}
