import { ExternalLink, Loader2, Send, Unlink } from "@/components/icons";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useSession } from "@/features/auth/use-session";
import { useCurrentBusiness } from "@/hooks/queries/use-account";
import { isUnavailable, useCreateTelegramCode, useDisconnectTelegram, useTelegramStatus } from "@/hooks/queries/use-telegram";
import { getErrorMessage } from "@/lib/data";
import { formatClockTime, formatDateTime } from "@/lib/format";
import type { TelegramLink, TelegramLinkCode } from "@/types";
import { AgendaCard, AgendaCardError, AgendaCardSkeleton, type AgendaCardProps, type AgendaPerson } from "./agenda-card-parts";
import { CopyLinkButton } from "./copy-link-button";
import { QrImage } from "./qr-image";

const TITLE = "Avisos por Telegram";

/** El código vale 15 minutos: después ya no se pregunta si quedó unido. */
const CODE_MINUTES = 15;

/** Lo que llega (RF-007, RF-008 y RF-012), en pocas palabras. El comprobante va con su foto o PDF (decisión del dueño). */
const WHAT_ARRIVES: Record<AgendaPerson, string> = {
  own: "Te llegan al momento tus citas nuevas, movidas y canceladas, las confirmaciones y los comprobantes de pago de tus pacientes (con su archivo), y cada mañana tu agenda del día. El paciente va a medias («María P.»).",
  other:
    "Le llegan al momento sus citas nuevas, movidas y canceladas, las confirmaciones y los comprobantes de pago de sus pacientes (con su archivo), y cada mañana su agenda del día. El paciente va a medias («María P.»).",
};

interface ActiveCode extends TelegramLinkCode {
  /** Hasta cuándo se pregunta si quedó unido, con el reloj de este aparato. */
  until: number;
  expired: boolean;
}

/**
 * «Avisos por Telegram» de una ficha (spec 062, RF-001 a RF-005). Sin vínculo, «Activar avisos por Telegram» pide un
 * código de un solo uso y muestra su QR, «Abrir Telegram» y cuándo vence; mientras vale, pregunta cada 3 s si el
 * profesional ya tocó «Iniciar». Con vínculo, a qué cuenta quedó unida, desde cuándo y «Desconectar». Sin las claves
 * del bot en la API, sólo el propietario la ve («Sin configurar»).
 */
export function TelegramCard({ professional, person, size }: AgendaCardProps) {
  const { session } = useSession();
  const timezone = useCurrentBusiness().data?.timezone;
  const [code, setCode] = useState<ActiveCode | null>(null);
  const status = useTelegramStatus(professional.id, code !== null && !code.expired);
  const create = useCreateTelegramCode(professional.id);
  const link = status.data?.configured ? status.data.link : null;
  // Con el vínculo hecho, el código ya se usó: se deja de preguntar.
  const waiting = code !== null && !code.expired && !link;
  const announced = useRef<string | null>(null);

  // A los 15 minutos el código ya no sirve: deja de preguntar y ofrece otro.
  useEffect(() => {
    if (!code || code.expired) return;
    const timeout = setTimeout(() => setCode((current) => current && { ...current, expired: true }), code.until - Date.now());
    return () => clearTimeout(timeout);
  }, [code]);

  // Tocó «Iniciar» en Telegram mientras el QR estaba en pantalla: se avisa una vez por código.
  useEffect(() => {
    if (!link || !code || announced.current === code.deepLink) return;
    announced.current = code.deepLink;
    toast.success("Telegram conectado", {
      description: person === "own" ? "Desde ahora te llegan ahí los avisos de tu agenda." : "Desde ahora le llegan ahí los avisos de su agenda.",
    });
  }, [link, code, person]);

  // Un fallo al preguntar mientras espera no borra el QR: sigue con lo último que llegó.
  if (!status.data) {
    if (!status.isError) return <AgendaCardSkeleton size={size} />;
    if (isUnavailable(status.error)) return null;
    return <AgendaCardError icon={Send} title={TITLE} size={size} onRetry={() => status.refetch()} />;
  }

  if (!status.data.configured) {
    if (session?.role !== "owner") return null;
    return (
      <AgendaCard
        icon={Send}
        title={TITLE}
        size={size}
        badge={<Badge variant="outline">Sin configurar</Badge>}
        description="Los avisos por Telegram todavía no están activos en Agenda360. Cuando lo estén, podrás activarlos aquí."
      />
    );
  }

  if (link) {
    return (
      <LinkedView
        professional={professional}
        person={person}
        size={size}
        link={link}
        timezone={timezone}
        // El código de antes ya se usó: al desconectar se empieza de cero.
        onDisconnected={() => setCode(null)}
      />
    );
  }

  const start = () =>
    create.mutate(undefined, {
      onSuccess: (created) => setCode({ ...created, until: Date.now() + CODE_MINUTES * 60_000, expired: false }),
      onError: (error) => toast.error(getErrorMessage(error)),
    });

  return (
    <AgendaCard
      icon={Send}
      title={TITLE}
      size={size}
      badge={<Badge variant="outline">Sin conectar</Badge>}
      description={WHAT_ARRIVES[person]}
    >
      {waiting ? (
        <div className="grid gap-4 rounded-lg border p-3 sm:grid-cols-[auto_1fr] sm:items-center">
          <QrImage value={code.deepLink} label="Código QR que abre el bot de Agenda360 en Telegram" className="justify-self-center" />
          <div className="grid gap-3">
            <p className="text-sm">
              {person === "own"
                ? "Escanéalo con la cámara de tu celular y toca «Iniciar» en Telegram. Si ya estás en el celular, toca «Abrir Telegram»."
                : `Que ${professional.displayName} lo escanee con la cámara de su celular y toque «Iniciar» en Telegram. Si lo abres tú, los avisos te llegarán a ti.`}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <a href={code.deepLink} target="_blank" rel="noopener noreferrer">
                  <ExternalLink aria-hidden /> Abrir Telegram
                </a>
              </Button>
              {person === "other" && <CopyLinkButton url={code.deepLink} />}
            </div>
            <p className="text-xs text-muted-foreground">
              El código sirve una sola vez y vence a las {formatClockTime(code.expiresAt, timezone)}
              {status.data.botUsername && <> · Es el bot @{status.data.botUsername}</>}
            </p>
            <p role="status" aria-live="polite" className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
              {person === "own" ? "Esperando a que toques «Iniciar»…" : "Esperando a que toque «Iniciar»…"}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid gap-2">
          {code?.expired && (
            <p role="status" className="text-sm text-muted-foreground">
              El código venció sin usarse. Genera otro para activarlos.
            </p>
          )}
          <div>
            <Button type="button" onClick={start} disabled={create.isPending}>
              {create.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden />}{" "}
              {code?.expired ? "Generar otro código" : "Activar avisos por Telegram"}
            </Button>
          </div>
        </div>
      )}
    </AgendaCard>
  );
}

/** Conectado: a qué cuenta de Telegram, desde cuándo y «Desconectar» (sólo de este negocio). */
function LinkedView({
  professional,
  person,
  size,
  link,
  timezone,
  onDisconnected,
}: AgendaCardProps & { link: TelegramLink; timezone: string | undefined; onDisconnected: () => void }) {
  const disconnect = useDisconnectTelegram(professional.id);
  const [confirming, setConfirming] = useState(false);
  const own = person === "own";

  const confirm = async () => {
    try {
      await disconnect.mutateAsync();
      onDisconnected();
      toast.success("Telegram desconectado");
    } catch (error) {
      toast.error(getErrorMessage(error));
      throw error;
    }
  };

  return (
    <AgendaCard
      icon={Send}
      title={TITLE}
      size={size}
      badge={<Badge className="bg-accent text-ink">Conectado</Badge>}
      description={WHAT_ARRIVES[person]}
    >
      <div className="grid gap-1 text-sm">
        <p>
          Conectado como <span className="font-semibold break-words text-ink">{link.telegramName || "una cuenta de Telegram"}</span>
        </p>
        <p className="text-muted-foreground">Desde el {formatDateTime(link.linkedAt, timezone)}</p>
      </div>
      {/* El soporte por Telegram (spec 063) lo usa quien está conectado: sólo se le dice al propio profesional. */}
      {own && <p className="text-sm text-muted-foreground">¿Dudas con Agenda360? Escríbenos con /soporte en el mismo chat de Telegram.</p>}
      <div>
        <Button type="button" variant="outline" onClick={() => setConfirming(true)}>
          <Unlink aria-hidden /> Desconectar
        </Button>
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="¿Desconectar Telegram?"
        description={
          own
            ? "Dejan de llegarte por Telegram los avisos de tu agenda en este negocio. Puedes volver a activarlos cuando quieras."
            : `Dejan de llegarle a ${professional.displayName} por Telegram los avisos de su agenda en este negocio. Puede volver a activarlos cuando quiera.`
        }
        confirmLabel="Desconectar"
        destructive
        onConfirm={confirm}
      />
    </AgendaCard>
  );
}
