import { useAuth } from "@/core/auth/auth-context";
import { BUSINESS_NAME } from "@/lib/artisan-data";

export const DEFAULT_TICKET_MESSAGE = "¡Gracias por tu compra!";

/** Lo que sale en el ticket: se edita en Ajustes › Tu negocio y tu ticket. */
export function useTicketBranding() {
  const { user } = useAuth();
  const meta = (user?.user_metadata ?? {}) as Record<string, string | undefined>;
  return {
    businessName: meta.business_name?.trim() || BUSINESS_NAME,
    businessLine: meta.business_type?.trim() || undefined,
    phone: meta.phone?.trim() || undefined,
    footer: meta.ticket_message?.trim() || DEFAULT_TICKET_MESSAGE,
  };
}
