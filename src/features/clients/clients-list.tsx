import { Link } from "react-router";
import { IncompleteBadge } from "@/components/shared/incomplete-badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { VerifyBadge } from "@/components/shared/verify-badge";
import { WhatsAppIcon } from "@/components/shared/whatsapp-icon";
import { Button } from "@/components/ui/button";
import { capitalize, formatCurrency, formatShortDate, plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import { getWhatsAppUrl } from "@/lib/whatsapp";
import { ClientActions } from "./client-actions";
import type { ClientListProps } from "./client-cards";
import { getClientSummary } from "./client-summary";
import { clientMissingFields, missingDataText } from "./missing-fields";

/** Nombre · próxima cita · última visita · por cobrar · botones. */
const COLUMNS = "@[44rem]:grid @[44rem]:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(4.5rem,auto)_auto]";

/**
 * Clientes en lista (spec 083): una fila por persona con cuándo viene y cuánto debe. Con ancho, en columnas; en el celular, el nombre con su
 * próxima cita y, a la derecha, lo que debe. Toda la fila abre la ficha.
 */
export function ClientsList({ clients, summaries, now, business, onEdit, onDelete }: ClientListProps) {
  return (
    <div className="rounded-xl border bg-card">
      <div aria-hidden className={cn("hidden gap-4 border-b px-4 py-2.5 text-xs text-muted-foreground", COLUMNS)}>
        <span className="pl-12">Cliente</span>
        <span>Próxima cita</span>
        <span>Última visita</span>
        <span className="text-right">Por cobrar</span>
        <span className="w-[4.25rem]" />
      </div>
      <ul className="divide-y">
        {clients.map((client) => {
          const summary = getClientSummary(summaries, client.id);
          const { nextAppointment: next, lastAppointment: last } = summary;
          const missing = clientMissingFields(client, business);
          const nextText = next ? `${next.date === now.date ? "Hoy" : capitalize(formatShortDate(next.date))}, ${next.startTime}` : null;
          const whatsAppUrl =
            client.phone && business
              ? getWhatsAppUrl(client.phone, business.timezone, `Hola ${client.name.split(" ")[0]}, te escribimos de ${business.name}.`)
              : null;
          return (
            <li key={client.id} className={cn("relative flex items-center gap-3 px-3 py-2.5 text-sm hover:bg-muted/50 @[44rem]:gap-4 @[44rem]:px-4", COLUMNS, !client.isActive && "bg-muted/40")}>
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <UserAvatar name={client.name} className="size-9 max-[320px]:hidden" />
                <div className="min-w-0">
                  <Link
                    to={`/dashboard/clients/${client.id}`}
                    className="block leading-snug font-semibold outline-none wrap-anywhere after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
                  >
                    {client.name}
                  </Link>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    <span className={cn("@[44rem]:hidden", nextText && "font-semibold text-ink")}>{nextText ?? "Sin próxima cita"}</span>
                    <span className="hidden @[44rem]:inline">
                      {client.documentId ? `Cédula ${client.documentId}` : "Sin cédula"}
                    </span>
                    {!client.isActive && ", inactivo"}
                  </p>
                  {(client.claimedClientId || missing.length > 0) && (
                    <span className="mt-1 flex flex-wrap gap-1.5">
                      {client.claimedClientId && <VerifyBadge />}
                      {missing.length > 0 && <IncompleteBadge detail={missingDataText(missing)} />}
                    </span>
                  )}
                </div>
              </div>
              <span className={cn("hidden tabular-nums @[44rem]:block", nextText ? "font-semibold text-ink" : "text-muted-foreground")}>{nextText ?? "Sin agendar"}</span>
              <span className="hidden text-muted-foreground @[44rem]:block">
                {last ? capitalize(formatShortDate(last.date)) : "Ninguna"}
                <span className="block text-xs">{plural(summary.totalAppointments, "cita", "citas")}</span>
              </span>
              <span className="shrink-0 text-right tabular-nums">
                {summary.pendingAmount > 0 ? (
                  <>
                    <span className="font-semibold">{formatCurrency(summary.pendingAmount, business?.currency)}</span>
                    <span className="block text-[0.6875rem] text-muted-foreground @[44rem]:sr-only">por cobrar</span>
                  </>
                ) : (
                  <span className="text-muted-foreground @max-[44rem]:hidden">Al día</span>
                )}
              </span>
              <span className="relative z-10 flex shrink-0 items-center justify-end gap-1 @[44rem]:w-[4.25rem]">
                {whatsAppUrl && (
                  <Button asChild size="icon-sm" variant="ghost" aria-label={`Escribir a ${client.name} por WhatsApp`} title="WhatsApp">
                    <a href={whatsAppUrl} target="_blank" rel="noreferrer">
                      <WhatsAppIcon />
                    </a>
                  </Button>
                )}
                <ClientActions client={client} onEdit={onEdit} onDelete={onDelete} className="max-[360px]:hidden" />
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
