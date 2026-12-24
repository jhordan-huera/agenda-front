import { useEffect, useRef } from "react";
import { ArrowLeft, Check, CircleAlert, Clock } from "@/components/icons";
import { ErrorState } from "@/components/shared/error-state";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { groupItemsByDay } from "@/features/activity/day-groups";
import { useWhatsAppTeamChat } from "@/hooks/queries/use-admin";
import { formatClockTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { WhatsAppTeamChat, WhatsAppTeamMessage } from "@/types";
import { messageLabel, missingText, reasonText, textParts } from "./chat-text";

/** El texto con sus negritas. Los enlaces van como llegaron, sin abrirse: llevan al panel del negocio. */
function MessageText({ text }: { text: string }) {
  return (
    <p className="text-sm break-words whitespace-pre-wrap">
      {textParts(text).map((part, index) =>
        part.type === "bold" ? (
          <strong key={index}>{part.text}</strong>
        ) : part.type === "italic" ? (
          <em key={index}>{part.text}</em>
        ) : part.type === "url" ? (
          <span key={index} className="text-xs break-all text-primary">
            {part.text}
          </span>
        ) : (
          part.text
        ),
      )}
    </p>
  );
}

function Bubble({ message }: { message: WhatsAppTeamMessage }) {
  if (message.status === "skipped") {
    return (
      <p className="max-w-[90%] self-center rounded-lg bg-(--chat-in) px-3 py-1 text-center text-xs text-muted-foreground shadow-xs">
        {messageLabel(message)}: no se envió, {reasonText(message.reason)} · {formatClockTime(message.at)}
      </p>
    );
  }
  const received = message.direction === "in";
  const failed = message.status === "failed";
  return (
    <div
      className={cn(
        "max-w-[88%] rounded-2xl px-3 py-2 sm:max-w-[75%]",
        "shadow-xs",
        received ? "self-start rounded-bl-sm bg-(--chat-in)" : "self-end rounded-br-sm bg-(--chat-out)",
        failed && "ring-1 ring-destructive",
      )}
    >
      <span className="sr-only">{received ? "Respondió: " : "Se le envió: "}</span>
      {!message.text && !received && <p className="text-sm font-semibold">{messageLabel(message)}</p>}
      {message.text ? <MessageText text={message.text} /> : <p className="text-sm text-muted-foreground">{missingText(message)}</p>}
      <p className={cn("mt-1 flex items-center justify-end gap-1 text-right text-xs", failed ? "text-destructive" : "text-muted-foreground")}>
        {failed ? (
          <>
            <CircleAlert className="size-3.5 shrink-0" aria-hidden /> No enviado: {reasonText(message.reason)}
          </>
        ) : message.status === "pending" ? (
          <>
            <Clock className="size-3.5 shrink-0" aria-hidden /> En cola
          </>
        ) : (
          <>
            <span className="tabular-nums">{formatClockTime(message.at)}</span>
            {!received && <Check className="size-3.5 shrink-0" aria-label="Enviado" />}
          </>
        )}
      </p>
      {!!message.buttons?.length && (
        <ul aria-label="Botones del mensaje" className="-mx-3 mt-2 -mb-2 divide-y divide-foreground/10 border-t border-foreground/10">
          {message.buttons.map((button) => (
            <li key={button} className="px-3 py-2 text-center text-sm font-medium text-primary">
              {button}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * La conversación con un profesional (spec 074), sólo para ver: se abre en lo último. `opened`: se tocó en la lista (en el
 * celular, antes está montada pero oculta, sin alto para desplazarse).
 */
export function ChatView({ chat, opened, onBack }: { chat: WhatsAppTeamChat; opened: boolean; onBack: () => void }) {
  const conversation = useWhatsAppTeamChat(chat.professionalId);
  const messages = conversation.data?.messages ?? [];
  const scroller = useRef<HTMLDivElement>(null);
  const lastId = messages.at(-1)?.id;
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [chat.professionalId, lastId, opened]);

  return (
    <>
      <div className="flex items-center gap-3 border-b bg-(--chat-bar) px-3 py-2.5 sm:px-4">
        <Button variant="ghost" size="icon-sm" className="md:hidden" aria-label="Volver a los profesionales" onClick={onBack}>
          <ArrowLeft />
        </Button>
        <UserAvatar name={chat.professionalName} src={chat.avatarUrl} className="size-10 shrink-0" />
        <div className="min-w-0">
          <h2 className="truncate font-semibold">{chat.professionalName}</h2>
          <p className="truncate text-xs text-muted-foreground">
            {chat.businessName} · {chat.phone ? `${chat.toBusinessPhone ? "teléfono del negocio, " : ""}${chat.phone}` : "sin teléfono"}
          </p>
        </div>
      </div>
      <div ref={scroller} className="relative flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto bg-(--chat-wall) p-3 sm:p-4" tabIndex={0} role="log" aria-label={`Mensajes con ${chat.professionalName}`}>
        {conversation.isPending ? (
          <>
            <Skeleton className="h-20 w-2/3 self-end rounded-2xl" />
            <Skeleton className="h-10 w-1/3 rounded-2xl" />
            <Skeleton className="h-20 w-2/3 self-end rounded-2xl" />
          </>
        ) : conversation.isLoadingError ? (
          <ErrorState onRetry={() => conversation.refetch()} />
        ) : messages.length === 0 ? (
          <p className="m-auto max-w-xs text-center text-sm text-muted-foreground">
            {chat.phone
              ? "Todavía no se le ha enviado nada. Aquí saldrán sus avisos y lo que responda."
              : "No le llega nada: ni su cuenta ni el negocio tienen teléfono."}
          </p>
        ) : (
          <>
            {conversation.data.truncated && <p className="self-center rounded-lg bg-(--chat-in) px-3 py-1 text-xs text-muted-foreground shadow-xs">Sólo los últimos {messages.length} mensajes.</p>}
            {groupItemsByDay(messages, (message) => message.at).map((group) => (
              <section key={`${group.date}-${group.items[0].id}`} className="flex flex-col gap-2" aria-label={group.label}>
                <p className="my-1 self-center rounded-lg bg-(--chat-in) px-3 py-1 text-xs text-muted-foreground shadow-xs">{group.label}</p>
                {group.items.map((message) => (
                  <Bubble key={message.id} message={message} />
                ))}
              </section>
            ))}
          </>
        )}
      </div>
      <p className="border-t bg-(--chat-bar) px-4 py-2.5 text-center text-xs text-muted-foreground">
        {chat.optedOut
          ? "Pidió BAJA: no se le envía nada hasta que responda ALTA."
          : chat.enabled
            ? "Sólo para ver: los avisos salen solos cada 10 minutos."
            : "Los avisos de su negocio están apagados: no le llega nada nuevo."}
      </p>
    </>
  );
}
