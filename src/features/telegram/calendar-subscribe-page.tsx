import { CalendarPlus, LinkIcon } from "@/components/icons";
import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { Logo } from "@/components/shared/logo";
import { PageTitle } from "@/components/shared/page-title";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { isAppleMobile } from "@/features/install/install-prompt";
import { usePublicCalendarFeed } from "@/hooks/queries/use-telegram";
import { DataError } from "@/lib/data";
import type { PublicCalendarFeed } from "@/types";
import { QrImage } from "./qr-image";

type Device = "apple" | "android" | "computer";

/** El iPad se presenta como Mac, pero con pantalla táctil (ver isAppleMobile). */
function detectDevice(): Device {
  if (isAppleMobile()) return "apple";
  return /android/i.test(navigator.userAgent) ? "android" : "computer";
}

/**
 * /calendario/:token (spec 062, RF-014 y RF-016), sin sesión: agrega la agenda del profesional a su calendario sin
 * descargar nada. En el iPhone y el iPad abre el Calendario con «Suscribirse» al cargar (y deja el botón por si el
 * navegador lo frena); en Android, Google Calendar; en la computadora, el QR de esta página para abrirla con el
 * celular. Sólo dice el nombre del calendario: nada de las citas.
 */
export default function CalendarSubscribePage() {
  const { token = "" } = useParams<{ token: string }>();
  const query = usePublicCalendarFeed(token);
  const feed = query.data;

  if (query.isPending) {
    return (
      <div className="min-h-screen bg-muted p-4 dark:bg-canvas" role="status" aria-label="Cargando">
        <div className="mx-auto grid max-w-xl gap-4 py-8">
          <Skeleton className="h-10 w-56" />
          <Skeleton className="h-52 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!feed) {
    const notFound = query.error instanceof DataError && query.error.code === "not_found";
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-muted p-4 dark:bg-canvas">
        <PageTitle title={notFound ? "Enlace no disponible" : "Agenda en el calendario"} />
        <Logo />
        {notFound ? (
          <EmptyState
            icon={LinkIcon}
            className="w-full max-w-md"
            title="Este enlace ya no funciona"
            description="Puede que se haya cambiado. Abre el enlace nuevo desde el panel de Agenda360 o escribe /calendario al bot de Agenda360 en Telegram."
          />
        ) : (
          <ErrorState className="w-full max-w-md" onRetry={() => query.refetch()} />
        )}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-muted dark:bg-canvas">
      <PageTitle title="Agregar tu agenda al calendario" />
      <header className="border-b bg-background">
        <div className="mx-auto max-w-xl px-4 py-4">
          <Logo />
        </div>
      </header>
      <main className="mx-auto grid w-full max-w-xl flex-1 content-start gap-4 px-4 py-6">
        <section aria-labelledby="calendar-title" className="space-y-5 rounded-2xl border bg-background p-5 sm:p-6">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Tu agenda en el calendario</p>
            <h1 id="calendar-title" className="text-2xl leading-tight font-extrabold tracking-[-0.02em] break-words">
              {feed.calendarName}
            </h1>
          </div>
          <Steps feed={feed} />
        </section>
      </main>
    </div>
  );
}

function Steps({ feed }: { feed: PublicCalendarFeed }) {
  const [device] = useState(detectDevice);
  const opened = useRef(false);

  // En el iPhone y el iPad, el Calendario pregunta «Suscribirse» sin tocar nada (una sola vez, también en desarrollo).
  useEffect(() => {
    if (device !== "apple" || opened.current) return;
    opened.current = true;
    window.location.href = feed.webcalUrl;
  }, [device, feed.webcalUrl]);

  if (device === "apple") {
    return (
      <div className="grid gap-4">
        <p className="text-sm">
          Se abre el Calendario: toca «Suscribirse» y listo. Tus citas aparecen solas y cambian cuando cambian en la agenda.
        </p>
        <Button asChild size="lg" className="w-full sm:w-fit">
          <a href={feed.webcalUrl}>
            <CalendarPlus aria-hidden /> Agregar al Calendario
          </a>
        </Button>
        <p className="text-xs text-muted-foreground">Si no se abre, abre esta página en Safari y toca el botón.</p>
      </div>
    );
  }

  if (device === "android") {
    return (
      <div className="grid gap-4">
        <p className="text-sm">Se abre Google Calendar con tu agenda: toca «Agregar» y tus citas aparecen en el calendario del celular.</p>
        <Button asChild size="lg" className="w-full sm:w-fit">
          <a href={feed.googleUrl} target="_blank" rel="noopener noreferrer">
            <CalendarPlus aria-hidden /> Agregar a Google Calendar
          </a>
        </Button>
        <p className="text-xs text-muted-foreground">
          Google la actualiza cada algunas horas, no al momento: un cambio puede tardar en verse.
        </p>
      </div>
    );
  }

  const pageUrl = `${window.location.origin}${window.location.pathname}`;
  return (
    <div className="grid gap-4">
      <div className="grid justify-items-center gap-4 sm:grid-cols-[auto_1fr] sm:items-center sm:justify-items-start">
        <QrImage value={pageUrl} label="Código QR de esta página, para abrirla con el celular" />
        <div className="space-y-2 text-sm">
          <p className="font-semibold">Ábrela con tu celular</p>
          <p className="text-muted-foreground">
            Escanea el código con la cámara del celular: en el iPhone se abre el Calendario y en Android, Google Calendar.
          </p>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        ¿Usas Google Calendar? También puedes{" "}
        <a
          href={feed.googleUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-foreground underline underline-offset-2 hover:no-underline"
        >
          agregarla desde aquí
        </a>
        : Google la pasa a tu celular.
      </p>
    </div>
  );
}
