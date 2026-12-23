import { useState } from "react";
import { Search } from "@/components/icons";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Input } from "@/components/ui/input";
import { dayLabel } from "@/features/activity/day-groups";
import { formatClockTime, formatNumericDate, normalizeSearch, toZonedDate } from "@/lib/format";
import { DEFAULT_TIMEZONE } from "@/lib/constants/app";
import { getZonedNow } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { WhatsAppTeamChat } from "@/types";
import { previewText } from "./chat-text";

/** La hora si es de hoy; si no, «Ayer» o la fecha. */
function shortWhen(at: string): string {
  const today = getZonedNow(DEFAULT_TIMEZONE).date;
  const date = toZonedDate(at);
  if (date === today) return formatClockTime(at);
  const label = dayLabel(date, today);
  return label === "Ayer" ? label : formatNumericDate(date);
}

/** Los profesionales, el del último mensaje primero (spec 074). */
export function ChatList({ chats, selected, onSelect }: { chats: WhatsAppTeamChat[]; selected: string | null; onSelect: (professionalId: string) => void }) {
  const [search, setSearch] = useState("");
  const term = normalizeSearch(search.trim());
  const shown = chats.filter((chat) => !term || [chat.professionalName, chat.businessName].some((value) => normalizeSearch(value).includes(term)));
  return (
    <>
      <div className="relative border-b p-3">
        <Search className="pointer-events-none absolute top-1/2 left-6 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          type="search"
          aria-label="Buscar un profesional o su negocio"
          placeholder="Buscar profesional…"
          className="h-9 pl-9"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto" aria-label="Profesionales">
        {shown.map((chat) => {
          const failed = chat.last?.status === "failed";
          return (
            <li key={chat.professionalId} className="border-b last:border-b-0">
              <button
                type="button"
                aria-current={chat.professionalId === selected}
                onClick={() => onSelect(chat.professionalId)}
                className={cn(
                  "flex w-full cursor-pointer items-center gap-3 px-3 py-3 text-left outline-none hover:bg-muted/60 focus-visible:bg-muted focus-visible:inset-ring-2 focus-visible:inset-ring-ring",
                  chat.professionalId === selected && "md:bg-muted",
                )}
              >
                <UserAvatar name={chat.professionalName} src={chat.avatarUrl} className="size-10 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-semibold">{chat.professionalName}</span>
                    {chat.last && <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{shortWhen(chat.last.at)}</span>}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">{chat.businessName}</span>
                  <span className={cn("block truncate text-xs", failed ? "text-destructive" : "text-muted-foreground")}>{previewText(chat.last)}</span>
                </span>
              </button>
            </li>
          );
        })}
        {shown.length === 0 && <li className="px-4 py-8 text-center text-sm text-muted-foreground">Nadie coincide con la búsqueda.</li>}
      </ul>
    </>
  );
}
