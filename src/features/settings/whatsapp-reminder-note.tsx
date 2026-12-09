import { useWhatsAppSummary } from "@/hooks/queries/use-whatsapp";
import { plural } from "@/lib/format";
import type { Business } from "@/types";

/**
 * Debajo de «Recordatorios» (spec 060), sólo en los negocios que habilitó el super admin: a cuántos pacientes les
 * llegan también por WhatsApp, o que el número está sin conexión. El negocio no lo enciende ni lo apaga.
 */
export function WhatsAppReminderNote({ business }: { business: Business }) {
  const summary = useWhatsAppSummary(business.whatsappReminders === true);
  if (!business.whatsappReminders || !summary.data?.enabled) return null;
  const { state, consenting } = summary.data;
  return (
    <p className="text-sm text-muted-foreground">
      {state !== "connected"
        ? "El WhatsApp de Agenda360 está sin conexión ahora: los recordatorios salen sólo por email hasta que vuelva."
        : consenting === 0
          ? "También por WhatsApp a los pacientes que lo acepten: al reservar online o en su ficha, cuando lo piden. Todavía no lo aceptó ninguno."
          : `También por WhatsApp a ${consenting === 1 ? "1 paciente que lo aceptó" : `${plural(consenting, "paciente", "pacientes")} que lo aceptaron`}.`}
    </p>
  );
}
