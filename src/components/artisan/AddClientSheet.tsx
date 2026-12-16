import { useState } from "react";
import { CircleNotchIcon, StorefrontIcon, UserIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { createClientFromName } from "@/lib/artisan-client";
import type { Client } from "@/lib/artisan-data";
import { Modal } from "@/components/ui/modal";
import { buttonClass } from "@/components/ui/button-styles";
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  onClose: () => void;
  onCreated: (client: Client) => void;
  /** Called after the client is created (e.g. to add to store) */
  onSave: (client: Client) => Promise<void>;
  title?: string;
  lastDeliveryLabel?: string;
};

const CHANNELS: { value: Client["channel"]; label: string; hint: string; Icon: typeof UserIcon }[] = [
  { value: "PDV", label: "Tienda que revende", hint: "Precio de mayoreo", Icon: StorefrontIcon },
  { value: "Público", label: "Cliente final", hint: "Precio público", Icon: UserIcon },
];

export function AddClientSheet({
  open,
  onClose,
  onCreated,
  onSave,
  title = "Nuevo cliente",
  lastDeliveryLabel = "Añadido hoy",
}: Props) {
  const [name, setName] = useState("");
  const [channel, setChannel] = useState<Client["channel"]>("PDV");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleClose = () => {
    setName("");
    setChannel("PDV");
    setIsSubmitting(false);
    setErrorMessage(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || isSubmitting) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const client = createClientFromName(name, channel, lastDeliveryLabel);
      await onSave(client);
      onCreated(client);
      toast.success(`Guardaste a ${client.name}`);
      handleClose();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "No pudimos guardar el cliente. Revisa tu conexión e inténtalo otra vez.",
      );
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={title}
      description="Así lo encuentras rápido la próxima vez que le vendas."
      dismissible={!isSubmitting}
      size="sm"
      footer={
        <>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleClose}
            className={buttonClass({ variant: "secondary", size: "md" })}
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="add-client-form"
            disabled={isSubmitting || !name.trim()}
            className={buttonClass({ variant: "primary", size: "md" })}
          >
            {isSubmitting ? (
              <>
                <CircleNotchIcon className="h-4 w-4 animate-spin" aria-hidden />
                Guardando…
              </>
            ) : (
              "Guardar cliente"
            )}
          </button>
        </>
      }
    >
      <form id="add-client-form" onSubmit={handleSubmit} className="space-y-5">
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md bg-danger-bg px-3 py-2.5 text-[13px] text-danger"
          >
            <WarningCircleIcon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <p>{errorMessage}</p>
          </div>
        )}
        <div>
          <label htmlFor="add-client-name" className="mb-1.5 block text-[13px] font-bold">
            Nombre
          </label>
          <input
            id="add-client-name"
            type="text"
            required
            autoFocus
            disabled={isSubmitting}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Tienda Río o Doña Lupe"
            className="h-12 w-full rounded-md border border-border bg-surface px-3.5 text-[16px] outline-none transition focus:border-text-primary focus:ring-3 focus:ring-cta/25 disabled:opacity-60"
          />
        </div>
        <fieldset>
          <legend className="mb-2 text-[13px] font-bold">¿Qué tipo de cliente es?</legend>
          <div className="grid grid-cols-2 gap-2">
            {CHANNELS.map(({ value, label, hint, Icon }) => {
              const active = channel === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  disabled={isSubmitting}
                  onClick={() => setChannel(value)}
                  className={cn(
                    "flex min-h-[64px] flex-col items-start gap-1 rounded-md border px-3 py-2.5 text-left transition disabled:opacity-60",
                    active
                      ? "border-text-primary bg-text-primary text-primary-foreground"
                      : "border-border bg-surface text-text-primary hover:border-text-primary",
                  )}
                >
                  <span className="flex items-center gap-1.5 text-[14px] font-bold">
                    <Icon className="h-4 w-4" weight={active ? "fill" : "regular"} aria-hidden />
                    {label}
                  </span>
                  <span className={cn("text-[12px]", active ? "text-rail-muted" : "text-text-muted")}>
                    {hint}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}
