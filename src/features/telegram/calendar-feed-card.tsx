import { CalendarPlus, ExternalLink, RefreshCw } from "@/components/icons";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { useCurrentBusiness } from "@/hooks/queries/use-account";
import { isUnavailable, useResetCalendarFeed, useTelegramStatus } from "@/hooks/queries/use-telegram";
import { getErrorMessage } from "@/lib/data";
import { formatDateTime, plural } from "@/lib/format";
import { AgendaCard, AgendaCardError, AgendaCardSkeleton, type AgendaCardProps, type AgendaPerson } from "./agenda-card-parts";
import { CopyLinkButton } from "./copy-link-button";

const TITLE: Record<AgendaPerson, string> = {
  own: "Tu agenda en el calendario del celular",
  other: "Su agenda en el calendario del celular",
};

const DESCRIPTION: Record<AgendaPerson, string> = {
  own: "Tus citas aparecen solas en el calendario de tu celular (iPhone o Google Calendar): se mueven si cambian y se quitan si se cancelan. Se agrega una sola vez, sin descargar nada, y el paciente va a medias.",
  other:
    "Sus citas aparecen solas en el calendario de su celular (iPhone o Google Calendar): se mueven si cambian y se quitan si se cancelan. Se agrega una sola vez, sin descargar nada, y el paciente va a medias.",
};

interface CalendarFeedCardProps extends AgendaCardProps {
  /** Las invitaciones de calendario por email (spec 027) están encendidas: con las dos, cada cita se ve dos veces. */
  calendarInvites?: boolean;
}

/**
 * «Tu agenda en el calendario del celular» (spec 062, RF-014 a RF-017): abre la página que agrega la suscripción
 * según el aparato, dice cuándo la leyó un calendario por última vez y «Cambiar el enlace» corta la anterior (si se
 * perdió el celular o el enlace se compartió). Funciona aunque Telegram no esté configurado.
 */
export function CalendarFeedCard({ professional, person, size, calendarInvites = false }: CalendarFeedCardProps) {
  const timezone = useCurrentBusiness().data?.timezone;
  const status = useTelegramStatus(professional.id);
  const reset = useResetCalendarFeed(professional.id);
  const [confirming, setConfirming] = useState(false);
  const own = person === "own";

  if (!status.data) {
    if (!status.isError) return <AgendaCardSkeleton size={size} />;
    if (isUnavailable(status.error)) return null;
    return <AgendaCardError icon={CalendarPlus} title={TITLE[person]} size={size} onRetry={() => status.refetch()} />;
  }
  const { pageUrl, readAt } = status.data.calendar;

  const confirm = async () => {
    try {
      await reset.mutateAsync();
      toast.success("Enlace cambiado", {
        description: own ? "Vuelve a agregar tu agenda en tu celular." : "Hay que volver a agregar su agenda en su celular.",
      });
    } catch (error) {
      toast.error(getErrorMessage(error));
      throw error;
    }
  };

  return (
    <AgendaCard icon={CalendarPlus} title={TITLE[person]} size={size} description={DESCRIPTION[person]}>
      <div className="flex flex-wrap gap-2">
        <Button asChild className="h-auto min-h-9 max-w-full whitespace-normal">
          <a href={pageUrl} target="_blank" rel="noopener noreferrer">
            <ExternalLink aria-hidden /> {own ? "Agregar mi agenda al calendario" : "Agregar su agenda al calendario"}
          </a>
        </Button>
        <CopyLinkButton url={pageUrl} />
      </div>
      <p className="text-sm text-muted-foreground">
        {readAt
          ? `${own ? "Tu" : "Su"} calendario la leyó ${readAgo(readAt, timezone)}.`
          : "Todavía no la lee ningún calendario."}
      </p>
      {calendarInvites && (
        <p className="rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
          {own
            ? "Tienes encendidas las invitaciones de calendario por email: si agregas tu agenda, apágalas para no ver cada cita dos veces."
            : "Tiene encendidas las invitaciones de calendario por email: si agrega su agenda, conviene apagarlas para no ver cada cita dos veces."}
        </p>
      )}
      <div className="border-t pt-3">
        <Button type="button" variant="ghost" size="sm" onClick={() => setConfirming(true)}>
          <RefreshCw aria-hidden /> Cambiar el enlace
        </Button>
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="¿Cambiar el enlace del calendario?"
        description={
          own
            ? "El enlace de ahora deja de funcionar y los calendarios que lo usan dejan de recibir tus citas. Úsalo si perdiste el celular o compartiste el enlace. Después, agrega tu agenda con el nuevo y borra el calendario anterior."
            : "El enlace de ahora deja de funcionar y los calendarios que lo usan dejan de recibir sus citas. Úsalo si perdió el celular o el enlace se compartió. Después, hay que agregar su agenda con el nuevo y borrar el calendario anterior."
        }
        confirmLabel="Cambiar el enlace"
        destructive
        onConfirm={confirm}
      />
    </AgendaCard>
  );
}

/** «hace un momento», «hace 10 minutos», «hace 3 horas», «hace 2 días» o, desde los 30 días, la fecha. */
function readAgo(iso: string, timezone: string | undefined, now = Date.now()): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
  if (minutes < 1) return "hace un momento";
  if (minutes < 60) return `hace ${plural(minutes, "minuto", "minutos")}`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${plural(hours, "hora", "horas")}`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `hace ${plural(days, "día", "días")}`;
  return `el ${formatDateTime(iso, timezone)}`;
}
