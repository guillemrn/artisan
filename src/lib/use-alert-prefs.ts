import { useCallback, useMemo } from "react";
import { toast } from "sonner";
import { useAuth } from "@/core/auth/auth-context";
import {
  alertKey,
  parseAlertPrefs,
  type AlertPrefs,
  type ClientInsight,
} from "@/lib/client-insights";

/** Preferencias de avisos guardadas en la cuenta (user_metadata.client_alerts), iguales en todos tus dispositivos. */
export function useAlertPrefs() {
  const { user, updateProfile } = useAuth();
  const raw = user?.user_metadata?.client_alerts;
  const prefs = useMemo(() => parseAlertPrefs(raw), [raw]);

  const save = useCallback(
    async (next: AlertPrefs, message: string) => {
      const { error } = await updateProfile({ client_alerts: JSON.stringify(next) });
      if (error) toast.error("No pudimos guardar el cambio. Intenta de nuevo.");
      else toast.success(message);
    },
    [updateProfile],
  );

  return {
    prefs,
    /** Oculta el aviso hasta que cambie algo (otra venta, otra deuda). */
    dismiss: (i: ClientInsight) =>
      save(
        { ...prefs, dismissed: { ...prefs.dismissed, [i.client.id]: alertKey(i) } },
        "Listo, ya no lo verás hasta que cambie algo",
      ),
    /** No avisar nunca de este cliente. */
    mute: (clientId: string) =>
      save(
        { ...prefs, muted: [...new Set([...prefs.muted, clientId])] },
        "Ya no te avisaremos de este cliente",
      ),
    /** Vuelve a mostrar sus avisos. */
    restore: (clientId: string) => {
      const dismissed = { ...prefs.dismissed };
      delete dismissed[clientId];
      return save(
        { ...prefs, dismissed, muted: prefs.muted.filter((id) => id !== clientId) },
        "Te volveremos a avisar de este cliente",
      );
    },
    /** Enciende o apaga un tipo de aviso para todos los clientes. */
    setKind: (kind: "debt" | "late", on: boolean) =>
      save(
        { ...prefs, off: { ...prefs.off, [kind]: !on } },
        on ? "Aviso encendido" : "Aviso apagado",
      ),
  };
}
