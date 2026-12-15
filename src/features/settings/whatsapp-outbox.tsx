import { Inbox, MessageCircle } from "@/components/icons";
import { ErrorState } from "@/components/shared/error-state";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useWhatsAppMessages } from "@/hooks/queries/use-whatsapp";
import { formatDateTime } from "@/lib/format";
import type { WhatsAppMessage } from "@/types";

const KIND_LABELS: Record<WhatsAppMessage["kind"], string> = {
  reminder: "Recordatorio",
  opt_out: "Confirmación de la baja",
  auto_reply: "Respuesta automática",
};

const REASONS: Record<NonNullable<WhatsAppMessage["reason"]>, string> = {
  no_whatsapp: "El número no tiene WhatsApp.",
  expired: "La cita ya había empezado.",
  cancelled: "La cita se canceló.",
  rescheduled: "La cita cambió de fecha u hora: va el recordatorio de la nueva.",
  consent_removed: "El paciente ya no quiere recibirlos.",
  disabled: "Los recordatorios por WhatsApp se apagaron.",
};

function deliveryOf(message: WhatsAppMessage): { label: string; variant: "outline" | "destructive" } {
  if (message.status === "sent") return { label: "Enviado", variant: "outline" };
  if (message.status === "pending") return { label: "En cola", variant: "outline" };
  if (message.status === "skipped") return { label: "No salió", variant: "outline" };
  return { label: "Falló", variant: "destructive" };
}

/** El motivo en palabras; un fallo sin motivo es del servidor de WhatsApp. */
const reasonOf = (message: WhatsAppMessage) =>
  message.reason ? REASONS[message.reason] : message.status === "failed" ? "El servidor de WhatsApp no respondió." : null;

/**
 * «WhatsApp enviados» (spec 060), debajo de los emails en Configuración → Notificaciones: los últimos 100 mensajes
 * del número de Agenda360 a los pacientes del negocio, con lo que no salió y por qué. Sin los teléfonos.
 */
export function WhatsAppOutbox({ timezone }: { timezone?: string }) {
  const messages = useWhatsAppMessages(true);

  return (
    <Card>
      <CardHeader>
        <CardTitle>WhatsApp enviados</CardTitle>
        <CardDescription>Los recordatorios de cita a los pacientes que los aceptaron, y las respuestas del número de Agenda360.</CardDescription>
      </CardHeader>
      <CardContent>
        {messages.isPending ? (
          <Skeleton className="h-40" />
        ) : messages.isError ? (
          <ErrorState onRetry={() => messages.refetch()} />
        ) : messages.data.length === 0 ? (
          <div className="flex flex-col items-center rounded-lg border border-dashed px-4 py-10 text-center">
            <Inbox className="size-6 text-muted-foreground" aria-hidden />
            <p className="mt-2 text-sm font-medium">Todavía no se ha enviado ningún WhatsApp</p>
            <p className="text-xs text-muted-foreground">Los recordatorios salen con la misma antelación que los emails.</p>
          </div>
        ) : (
          <ul className="max-h-[28rem] divide-y overflow-y-auto rounded-lg border">
            {messages.data.map((message) => {
              const delivery = deliveryOf(message);
              const reason = reasonOf(message);
              return (
                <li key={message.id} className="flex items-start gap-3 px-4 py-3">
                  <MessageCircle className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{message.clientName ?? "Sin ficha en el negocio"}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {KIND_LABELS[message.kind]} · {formatDateTime(message.sentAt ?? message.createdAt, timezone)}
                    </span>
                    {reason && <span className="mt-0.5 block text-xs text-muted-foreground">{reason}</span>}
                  </span>
                  <Badge variant={delivery.variant} className="shrink-0">
                    {delivery.label}
                  </Badge>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
