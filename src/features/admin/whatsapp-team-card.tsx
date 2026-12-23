import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { CircleAlert, CircleCheck, CircleDashed, Clock, Loader2, MessageCircle, Smartphone, Unplug, type AppIcon } from "@/components/icons";
import { CardTitleIcon } from "@/components/shared/card-title-icon";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useLinkWhatsAppTeam, useUnlinkWhatsAppTeam, useWhatsAppTeamStatus } from "@/hooks/queries/use-admin";
import { getErrorMessage } from "@/lib/data";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { WhatsAppTeamState, WhatsAppTeamStatus } from "@/types";

const STATES: Record<WhatsAppTeamState, { label: string; icon: AppIcon; className: string }> = {
  unlinked: { label: "Sin vincular", icon: CircleDashed, className: "text-muted-foreground" },
  link_requested: { label: "Esperando el código…", icon: Clock, className: "text-foreground" },
  pairing: { label: "Escribe el código en el celular", icon: Smartphone, className: "text-primary" },
  linked: { label: "Vinculado", icon: CircleCheck, className: "text-primary" },
  unlink_requested: { label: "Desvinculando…", icon: Clock, className: "text-muted-foreground" },
  logged_out: { label: "Se desvinculó", icon: Unplug, className: "text-destructive" },
};

/** Por qué terminó mal lo último, en palabras. */
const ERRORS: Record<string, string> = {
  codigo_vencido: "El código venció sin escribirse en el celular. Pídelo otra vez.",
  sin_conexion: "WhatsApp no respondió en la última pasada. Se vuelve a intentar sola.",
  sesion_cerrada: "WhatsApp cerró la sesión (o se quitó desde «Dispositivos vinculados»). Vuelve a vincularlo; los avisos esperan.",
  no_termino: "La vinculación no terminó. Pídela otra vez.",
  error: "La última pasada falló. Se vuelve a intentar sola.",
};

/**
 * «WhatsApp del equipo» (spec 071), en /admin → Configuración: el chip aparte desde el que salen los avisos de la agenda
 * a los profesionales. Vincular y desvincular los hace la pasada del cron (cada 10 minutos): aquí se piden, y mientras
 * se espera, la tarjeta se actualiza sola y muestra el código para escribir en el celular del chip.
 */
export function WhatsAppTeamCard() {
  const status = useWhatsAppTeamStatus();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2.5">
          <CardTitleIcon icon={Smartphone} />
          WhatsApp del equipo
        </CardTitle>
        <CardDescription>
          El chip aparte desde el que salen los avisos de la agenda a los profesionales. Cada negocio se habilita en su ficha,
          en Ajustes.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {status.isPending ? (
          <Skeleton className="h-28 w-full" />
        ) : status.isError ? (
          <ErrorState onRetry={() => status.refetch()} />
        ) : (
          <WhatsAppTeamDetails status={status.data} />
        )}
      </CardContent>
    </Card>
  );
}

function WhatsAppTeamDetails({ status }: { status: WhatsAppTeamStatus }) {
  const state = STATES[status.state];
  const Icon = state.icon;
  const error = status.lastError ? (ERRORS[status.lastError] ?? ERRORS.error) : null;
  const canLink = status.state === "unlinked" || status.state === "logged_out";
  return (
    <div className="space-y-4">
      <p className={cn("flex items-center gap-2 font-medium", state.className)}>
        <Icon className="size-4.5 shrink-0" aria-hidden />
        {state.label}
        {status.phone && <span className="font-normal text-muted-foreground tabular-nums">· {status.phone}</span>}
      </p>

      {status.state === "link_requested" && (
        <p className="text-sm text-muted-foreground">
          El código aparece aquí en la próxima pasada del cron, en 10 minutos como mucho. Para no esperar: en GitHub, Actions →
          «Recordatorios y correos» → Run workflow. Ten a mano el celular del chip: el código dura unos 3 minutos.
        </p>
      )}
      {status.state === "pairing" && status.pairingCode && <PairingCode code={status.pairingCode} expiresAt={status.pairingExpiresAt} />}
      {error && (canLink || status.state === "linked") && (
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {error}
        </p>
      )}

      {(status.state === "linked" || status.state === "logged_out" || status.pending > 0) && (
        <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">Enviados hoy</dt>
            <dd className="mt-0.5 font-medium tabular-nums">
              {status.sentToday} de {status.dailyLimit}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">En cola</dt>
            <dd className="mt-0.5 font-medium tabular-nums">{status.pending}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Última pasada</dt>
            <dd className="mt-0.5 font-medium">{status.lastPassAt ? formatDateTime(status.lastPassAt) : "Todavía no"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Último envío</dt>
            <dd className="mt-0.5 font-medium">{status.lastSentAt ? formatDateTime(status.lastSentAt) : "Ninguno todavía"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Negocios habilitados</dt>
            <dd className="mt-0.5 font-medium tabular-nums">{status.enabledBusinesses}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Respondieron BAJA</dt>
            <dd className="mt-0.5 font-medium tabular-nums">{status.optedOut}</dd>
          </div>
        </dl>
      )}

      {!canLink && (
        <Button variant="outline" size="sm" asChild>
          <Link to="/admin/whatsapp">
            <MessageCircle aria-hidden /> Ver los mensajes
          </Link>
        </Button>
      )}
      {canLink ? <LinkForm /> : <UnlinkButton status={status} />}
    </div>
  );
}

/** El código, grande, con los pasos del celular. */
function PairingCode({ code, expiresAt }: { code: string; expiresAt: string | null }) {
  return (
    <div className="space-y-3 rounded-lg border bg-muted/40 p-4">
      <p className="font-mono text-3xl font-semibold tracking-[0.2em] tabular-nums" aria-label={`Código ${code.split("").join(" ")}`}>
        {code}
      </p>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
        <li>En el celular del chip, abre WhatsApp → Dispositivos vinculados → Vincular un dispositivo.</li>
        <li>Toca «Vincular con el número de teléfono» y escribe este código.</li>
      </ol>
      {expiresAt && <p className="text-xs text-muted-foreground">Vence a las {formatDateTime(expiresAt)}.</p>}
    </div>
  );
}

function LinkForm() {
  const [phone, setPhone] = useState("");
  const link = useLinkWhatsAppTeam();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await link.mutateAsync(phone);
      toast.success("Listo: el código aparece aquí en la próxima pasada del cron");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <form onSubmit={submit} className="space-y-2">
      <Label htmlFor="whatsapp-team-phone">Número del chip</Label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id="whatsapp-team-phone"
          inputMode="tel"
          autoComplete="off"
          placeholder="+593 99 000 0000"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          className="sm:max-w-60"
        />
        <Button type="submit" disabled={!phone.trim() || link.isPending}>
          {link.isPending && <Loader2 className="animate-spin" aria-hidden />}
          Vincular
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Usa un número aparte, no el tuyo: es la vía no oficial de WhatsApp y el número podría bloquearse.
      </p>
    </form>
  );
}

function UnlinkButton({ status }: { status: WhatsAppTeamStatus }) {
  const [open, setOpen] = useState(false);
  const unlink = useUnlinkWhatsAppTeam();
  if (status.state === "unlink_requested" || status.state === "pairing") return null;
  const cancelOnly = status.state === "link_requested";

  const confirm = async () => {
    try {
      await unlink.mutateAsync();
      toast.success(cancelOnly ? "Vinculación cancelada" : "Se desvincula en la próxima pasada del cron");
    } catch (error) {
      toast.error(getErrorMessage(error));
      throw error;
    }
  };

  return (
    <>
      <Button variant="outline" onClick={() => (cancelOnly ? void confirm().catch(() => undefined) : setOpen(true))} disabled={unlink.isPending}>
        {cancelOnly ? "Cancelar" : "Desvincular"}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="¿Desvincular el WhatsApp del equipo?"
        description="Se cierra el dispositivo en WhatsApp y se borra la sesión guardada. Los avisos dejan de salir hasta que lo vuelvas a vincular."
        confirmLabel="Desvincular"
        destructive
        onConfirm={confirm}
      />
    </>
  );
}
