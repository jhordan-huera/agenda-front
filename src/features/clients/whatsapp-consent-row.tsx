import { useId } from "react";
import { toast } from "sonner";
import { WhatsAppIcon } from "@/components/shared/whatsapp-icon";
import { Switch } from "@/components/ui/switch";
import { useSetWhatsAppConsent } from "@/hooks/queries/use-whatsapp";
import { getErrorMessage } from "@/lib/data";
import { formatDate, toZonedDate } from "@/lib/format";
import type { Business, Client } from "@/types";

/** «el 9 de diciembre de 2026», en la zona del negocio. */
const onDay = (iso: string, timezone: string) => formatDate(toZonedDate(iso, timezone), "'el' d 'de' MMMM 'de' yyyy");

/** Desde cuándo y cómo: quién lo aceptó o lo quitó. */
function historyOf(client: Client, timezone: string): string | null {
  const at = client.whatsappRemindersAt;
  if (!at) return null;
  const day = onDay(at, timezone);
  if (client.whatsappReminders) {
    return client.whatsappRemindersSource === "booking" ? `Lo aceptó al reservar online ${day}.` : `Lo marcó el equipo ${day}, a pedido del paciente.`;
  }
  return client.whatsappRemindersSource === "reply" ? `Se dio de baja respondiendo BAJA ${day}.` : `Lo quitó el equipo ${day}.`;
}

/**
 * «Recordatorios por WhatsApp» en la ficha del paciente (spec 060). Se ve en los negocios que habilitó el super admin
 * (y en una ficha que todavía los acepta, para poder quitarlos). Quien puede editar pacientes la marca cuando el
 * paciente lo pide; los demás sólo la ven.
 */
export function WhatsAppConsentRow({ client, business, canEdit }: { client: Client; business: Business; canEdit: boolean }) {
  const id = useId();
  const save = useSetWhatsAppConsent();
  if (client.restricted || (!business.whatsappReminders && !client.whatsappReminders)) return null;
  const checked = client.whatsappReminders ?? false;
  const history = historyOf(client, business.timezone);
  const note = checked && !client.phone ? "Sin teléfono en la ficha: no le llegan hasta que tenga uno." : history;

  const change = async (enabled: boolean) => {
    try {
      await save.mutateAsync({ clientId: client.id, enabled });
      toast.success(enabled ? "Recibirá los recordatorios por WhatsApp" : "Ya no recibirá recordatorios por WhatsApp");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <div className="flex items-start gap-3">
      <WhatsAppIcon className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 flex-1">
        {canEdit ? (
          <label htmlFor={id} className="block">
            Recordatorios por WhatsApp
          </label>
        ) : (
          <p>
            Recordatorios por WhatsApp: <span className="font-medium">{checked ? "Sí" : "No"}</span>
          </p>
        )}
        {note && (
          <p id={`${id}-note`} className="text-xs text-muted-foreground">
            {note}
          </p>
        )}
      </div>
      {canEdit && (
        <Switch
          id={id}
          aria-describedby={note ? `${id}-note` : undefined}
          checked={checked}
          disabled={save.isPending || (!checked && !business.whatsappReminders)}
          onCheckedChange={change}
        />
      )}
    </div>
  );
}
