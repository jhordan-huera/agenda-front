import { Link, useSearchParams } from "react-router";
import { CircleAlert, MessageCircle, Settings } from "@/components/icons";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { PageTitle } from "@/components/shared/page-title";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { FigureChip, FigureRowSkeleton } from "@/features/admin/figure-card";
import { ChatList } from "@/features/admin/whatsapp-chat/chat-list";
import { ChatView } from "@/features/admin/whatsapp-chat/chat-view";
import { MonthFigures } from "@/features/admin/whatsapp-chat/month-figures";
import { seriousTeamError } from "@/features/admin/whatsapp-team-errors";
import { useWhatsAppTeamChats, useWhatsAppTeamMonth, useWhatsAppTeamStatus } from "@/hooks/queries/use-admin";
import { cn } from "@/lib/utils";
import "@/features/admin/whatsapp-chat/whatsapp-colors.css";

/**
 * /admin → WhatsApp (spec 074): lo que envía el chip del equipo a cada profesional y lo que responde, como un chat. En el
 * computador, la lista y la conversación; en el celular, primero la lista y `?chat=<agenda>` abre una. El recuadro lleva los
 * colores de WhatsApp (whatsapp-colors.css).
 */
export default function AdminWhatsAppPage() {
  const chats = useWhatsAppTeamChats();
  const status = useWhatsAppTeamStatus();
  const month = useWhatsAppTeamMonth();
  const [params, setParams] = useSearchParams();
  const all = chats.data ?? [];
  const requested = all.find((chat) => chat.professionalId === params.get("chat")) ?? null;
  // En el computador siempre hay uno abierto: el pedido o el más reciente.
  const current = requested ?? all[0] ?? null;
  const problem =
    status.data && status.data.state !== "linked"
      ? "El chip no está vinculado: no sale ningún mensaje. Vincúlalo en Configuración."
      : seriousTeamError(status.data?.lastError ?? null);

  const open = (professionalId: string) => setParams({ chat: professionalId }, { replace: requested !== null });
  const back = () => setParams({}, { replace: true });

  return (
    // En el celular, la lista baja con la página; una conversación abierta llena la pantalla.
    <div className={cn("@container flex h-[calc(100dvh-6.5rem)] min-h-96 flex-col gap-3 sm:gap-4 md:min-h-[44rem] lg:h-[calc(100dvh-4rem)]", !requested && "max-md:h-auto")}>
      <PageTitle title="WhatsApp" />
      <div className={cn(requested && "hidden md:block")}>
        <PageHeader
          title="WhatsApp"
          description="Lo que se envía a los profesionales y lo que responden este mes."
          actions={
            <>
              {status.data?.state === "linked" && (
                <span className="max-sm:grow-0!">
                  <FigureChip tone="good">Chip vinculado</FigureChip>
                </span>
              )}
              <Button variant="outline" size="sm" asChild>
                <Link to="/admin/settings?seccion=whatsapp">
                  <Settings /> El chip
                </Link>
              </Button>
            </>
          }
        />
        {problem && (
          <p role="status" className="mt-3 flex items-start gap-2 text-sm text-destructive">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            {problem}
          </p>
        )}
        {month.isPending ? (
          <div className="mt-4">
            <FigureRowSkeleton />
          </div>
        ) : (
          month.data && (
            <div className="mt-4">
              <MonthFigures month={month.data} status={status.data} />
            </div>
          )
        )}
      </div>
      {chats.isPending ? (
        <Skeleton className="min-h-0 flex-1 rounded-xl" />
      ) : chats.isLoadingError ? (
        <ErrorState onRetry={() => chats.refetch()} />
      ) : !current ? (
        <EmptyState
          icon={MessageCircle}
          title="Todavía no hay a quién escribirle"
          description="Enciende «Avisos por WhatsApp al equipo» en un negocio: en Negocios, dentro de su ficha, en Ajustes."
          action={
            <Button asChild>
              <Link to="/admin/businesses">Ir a Negocios</Link>
            </Button>
          }
        />
      ) : (
        <div className="panel-rise whatsapp-chat grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10 md:grid-cols-[17rem_minmax(0,1fr)] lg:grid-cols-[20rem_minmax(0,1fr)]">
          <section className={cn("min-h-0 flex-col md:flex md:border-r", requested ? "hidden" : "flex")} aria-label="Chats">
            <ChatList chats={all} selected={current.professionalId} onSelect={open} />
          </section>
          <section className={cn("min-h-0 min-w-0 flex-col md:flex", requested ? "flex" : "hidden")} aria-label="Conversación">
            <ChatView key={current.professionalId} chat={current} opened={requested !== null} onBack={back} />
          </section>
        </div>
      )}
    </div>
  );
}
