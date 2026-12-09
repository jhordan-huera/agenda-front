import { CircleCheck, CircleDashed, MessageCircle, Unplug, type LucideIcon } from "lucide-react";
import { CardTitleIcon } from "@/components/shared/card-title-icon";
import { ErrorState } from "@/components/shared/error-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useWhatsAppStatus } from "@/hooks/queries/use-admin";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { WhatsAppState, WhatsAppStatus } from "@/types";

const STATES: Record<WhatsAppState, { label: string; icon: LucideIcon; className: string; hint?: string }> = {
  connected: { label: "Conectado", icon: CircleCheck, className: "text-primary" },
  disconnected: {
    label: "Desconectado",
    icon: Unplug,
    className: "text-destructive",
    hint: "Los recordatorios salen sólo por email hasta que vuelva. Revisa el servidor y, si hace falta, vuelve a escanear el QR (infra/whatsapp/GUIA.md del backend).",
  },
  unconfigured: {
    label: "Sin configurar",
    icon: CircleDashed,
    className: "text-muted-foreground",
    hint: "Para empezar, sigue los pasos de infra/whatsapp/GUIA.md del backend: el servidor gratis de Oracle, Evolution API y el QR del número.",
  },
};

/**
 * «WhatsApp» (spec 060), en /admin → Configuración: el número de los recordatorios, como lo vio el cron en su última
 * pasada (cada 10 minutos), los envíos de hoy contra el tope diario y cuántos negocios lo tienen habilitado.
 */
export function WhatsAppStatusCard() {
  const status = useWhatsAppStatus();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2.5">
          <CardTitleIcon icon={MessageCircle} />
          WhatsApp
        </CardTitle>
        <CardDescription>El número de los recordatorios de cita. Cada negocio se habilita en su ficha, en Ajustes.</CardDescription>
      </CardHeader>
      <CardContent>
        {status.isPending ? (
          <Skeleton className="h-28 w-full" />
        ) : status.isError ? (
          <ErrorState onRetry={() => status.refetch()} />
        ) : (
          <WhatsAppStatusDetails status={status.data} />
        )}
      </CardContent>
    </Card>
  );
}

function WhatsAppStatusDetails({ status }: { status: WhatsAppStatus }) {
  const state = STATES[status.state];
  const Icon = state.icon;
  return (
    <div className="space-y-4">
      <p className={cn("flex items-center gap-2 font-medium", state.className)}>
        <Icon className="size-4.5 shrink-0" aria-hidden />
        {state.label}
      </p>
      {state.hint && <p className="text-sm text-muted-foreground">{state.hint}</p>}
      <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">Número</dt>
          <dd className="mt-0.5 font-medium tabular-nums">{status.number || "Todavía no se conoce"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Enviados hoy</dt>
          <dd className="mt-0.5 font-medium tabular-nums">
            {status.sentToday} de {status.dailyLimit}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Última comprobación</dt>
          <dd className="mt-0.5 font-medium">{status.checkedAt ? formatDateTime(status.checkedAt) : "Todavía no"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Último envío</dt>
          <dd className="mt-0.5 font-medium">{status.lastSentAt ? formatDateTime(status.lastSentAt) : "Ninguno todavía"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Negocios habilitados</dt>
          <dd className="mt-0.5 font-medium tabular-nums">{status.enabledBusinesses}</dd>
        </div>
      </dl>
    </div>
  );
}
