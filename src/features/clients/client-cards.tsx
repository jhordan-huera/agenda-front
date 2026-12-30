import { Link } from "react-router";
import { Mail, Phone } from "@/components/icons";
import { IncompleteBadge } from "@/components/shared/incomplete-badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { VerifyBadge } from "@/components/shared/verify-badge";
import { WhatsAppIcon } from "@/components/shared/whatsapp-icon";
import { Button } from "@/components/ui/button";
import { PendingBadge } from "@/features/payments/pending-badge";
import { capitalize, formatShortDate, plural } from "@/lib/format";
import type { ZonedNow } from "@/lib/time";
import { cn } from "@/lib/utils";
import { getWhatsAppUrl } from "@/lib/whatsapp";
import type { Business, Client } from "@/types";
import { ClientActions } from "./client-actions";
import { getClientSummary, type ClientSummary } from "./client-summary";
import { clientMissingFields, missingDataText } from "./missing-fields";

export interface ClientListProps {
  clients: Client[];
  summaries: Map<string, ClientSummary>;
  now: ZonedNow;
  business: Business | null | undefined;
  onEdit: (client: Client) => void;
  /** Sin esta acción (rol sin permiso) no se muestra "Eliminar". */
  onDelete?: (client: Client) => void;
}

/**
 * Clientes en tarjetas cortas (spec 083): quién es (nombre y cédula, y si está «Por verificar» o «Por completar»), cuándo
 * vuelve (próxima cita, resaltada si es hoy) y cómo contactarlo sin abrir la ficha (WhatsApp, llamar,
 * email). Toda la tarjeta abre la ficha.
 */
export function ClientCards({ clients, summaries, now, business, onEdit, onDelete }: ClientListProps) {
  return (
    <ul className="grid grid-cols-1 gap-3 @[38rem]:grid-cols-2 @[62rem]:grid-cols-3">
      {clients.map((client) => {
        const summary = getClientSummary(summaries, client.id);
        const next = summary.nextAppointment;
        const last = summary.lastAppointment;
        const nextIsToday = next?.date === now.date;
        const missing = clientMissingFields(client, business);
        const whatsAppUrl =
          client.phone && business
            ? getWhatsAppUrl(client.phone, business.timezone, `Hola ${client.name.split(" ")[0]}, te escribimos de ${business.name}.`)
            : null;

        return (
          <li
            key={client.id}
            className={cn(
              "group relative flex flex-col rounded-xl border bg-card p-4 transition-[border-color,box-shadow] duration-150 hover:border-ink/30 hover:shadow-[0_12px_28px_-18px_rgb(29_36_51/0.35)]",
              !client.isActive && "bg-muted/50",
            )}
          >
            <div className="flex items-start gap-3">
              <UserAvatar name={client.name} className="size-10" />
              <div className="min-w-0 flex-1">
                {/* El enlace cubre toda la tarjeta; los botones quedan por encima. */}
                <Link
                  to={`/dashboard/clients/${client.id}`}
                  className="block text-base leading-snug font-bold outline-none wrap-anywhere after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
                >
                  {client.name}
                </Link>
                <p className="text-[0.8125rem] text-muted-foreground tabular-nums">
                  {client.documentId ? `Cédula ${client.documentId}` : "Sin cédula"}
                  {!client.isActive && ", inactivo"}
                </p>
              </div>
              <ClientActions client={client} onEdit={onEdit} onDelete={onDelete} className="relative z-10 -mt-1 -mr-1.5" />
            </div>

            {(client.claimedClientId || missing.length > 0 || summary.pendingAmount > 0) && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {client.claimedClientId && <VerifyBadge />}
                {missing.length > 0 && <IncompleteBadge detail={missingDataText(missing)} />}
                <PendingBadge amount={summary.pendingAmount} currency={business?.currency} />
              </div>
            )}

            <div className="mt-auto flex items-end justify-between gap-2 pt-3">
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">Próxima cita</p>
                {next ? (
                  <p className="text-sm font-bold text-ink tabular-nums">
                    {nextIsToday ? "Hoy" : capitalize(formatShortDate(next.date))}, <span className={cn(nextIsToday && "marker")}>{next.startTime}</span>
                  </p>
                ) : (
                  <p className="text-sm">Sin agendar</p>
                )}
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {summary.totalAppointments ? plural(summary.totalAppointments, "cita", "citas") : "Sin citas"}
                  {last && `, la última el ${formatShortDate(last.date)}`}
                </p>
              </div>
              <div className="relative z-10 flex shrink-0 items-center gap-0.5">
                {client.email && (
                  <Button asChild size="icon-sm" variant="ghost" className="max-[340px]:hidden" aria-label={`Escribir un email a ${client.name}`} title={client.email}>
                    <a href={`mailto:${client.email}`}>
                      <Mail />
                    </a>
                  </Button>
                )}
                {client.phone && (
                  <Button asChild size="icon-sm" variant="ghost" aria-label={`Llamar a ${client.name}`} title={client.phone}>
                    <a href={`tel:${client.phone}`}>
                      <Phone />
                    </a>
                  </Button>
                )}
                {whatsAppUrl && (
                  <Button asChild size="icon-sm" variant="outline" aria-label={`Escribir a ${client.name} por WhatsApp`} title="WhatsApp">
                    <a href={whatsAppUrl} target="_blank" rel="noreferrer">
                      <WhatsAppIcon />
                    </a>
                  </Button>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
