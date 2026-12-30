import type { InfiniteData, UseInfiniteQueryResult } from "@tanstack/react-query";
import {
  ArrowUp,
  BadgeDollarSign,
  Ban,
  Calendar,
  Check,
  CircleAlert,
  Gift,
  History,
  Loader2,
  LockKeyhole,
  MessageCircle,
  Minus,
  Pencil,
  Plus,
  Settings2,
  UserRound,
  type AppIcon,
} from "@/components/icons";
import { Link } from "react-router";
import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AuditChanges } from "@/features/activity/audit-entry";
import { isFailedLogin } from "@/features/activity/audit-filters";
import { groupItemsByDay } from "@/features/activity/day-groups";
import { DEFAULT_TIMEZONE } from "@/lib/constants/app";
import { formatClockTime } from "@/lib/format";
import { getZonedNow } from "@/lib/time";
import { describeUserAgent } from "@/lib/user-agent";
import { cn } from "@/lib/utils";
import type { AdminAuditLog, AuditLogPage } from "@/types";
import { ledgerDay } from "./date-range";
import { entryLook, type EntryIcon, type EntryTone } from "./entry-look";

interface ActivityLedgerProps {
  feed: UseInfiniteQueryResult<InfiniteData<AuditLogPage<AdminAuditLog>>>;
  /** El super admin que mira: sus acciones dicen «Tú». */
  currentUserId?: string;
  /** «Limpiar los filtros» cuando no hay nada con ellos. */
  onClearFilters?: () => void;
}

/**
 * La actividad de /admin → Actividad (specs 049 y 081), como línea de tiempo: el día y, debajo, cada entrada con su
 * ícono (dice qué fue; el color, si pide atención), la frase, quién, el negocio como enlace a su ficha y la hora.
 */
export function ActivityLedger({ feed, currentUserId, onClearFilters }: ActivityLedgerProps) {
  if (feed.isPending) return <Skeleton className="h-72 rounded-xl" />;
  if (feed.isError) return <ErrorState onRetry={() => feed.refetch()} />;

  const entries = feed.data.pages.flatMap((page) => page.entries);
  if (entries.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-xl border border-dashed px-4 py-10 text-center">
        <History className="size-6 text-muted-foreground" aria-hidden />
        <p className="mt-2 text-sm font-medium">Sin actividad con estos filtros</p>
        {onClearFilters && (
          <Button type="button" variant="link" size="sm" onClick={onClearFilters}>
            Limpiar los filtros
          </Button>
        )}
      </div>
    );
  }

  const today = getZonedNow(DEFAULT_TIMEZONE).date;
  return (
    <div className="grid gap-5">
      {groupItemsByDay(entries, (entry) => entry.createdAt).map((group) => {
        const day = ledgerDay(group.date, today);
        return (
          <section key={group.date} aria-label={group.label}>
            <h3 className="mb-3 flex items-baseline gap-2 text-sm font-semibold">
              {day.title}
              <span className="text-xs font-normal text-muted-foreground">{day.subtitle}</span>
            </h3>
            <ol>
              {group.items.map((entry) => (
                <TimelineEntry
                  key={entry.id}
                  entry={entry}
                  // Un intento fallido contra tu cuenta no lo hiciste tú: va con el nombre de la cuenta.
                  mine={Boolean(currentUserId) && entry.actorId === currentUserId && !isFailedLogin(entry.action)}
                />
              ))}
            </ol>
          </section>
        );
      })}
      {feed.hasNextPage && (
        <Button
          type="button"
          variant="outline"
          className="justify-self-center"
          disabled={feed.isFetchingNextPage}
          onClick={() => feed.fetchNextPage()}
        >
          {feed.isFetchingNextPage && <Loader2 className="animate-spin" aria-hidden />}
          Cargar más
        </Button>
      )}
    </div>
  );
}

const ICONS: Record<EntryIcon, AppIcon> = {
  money: BadgeDollarSign,
  plan: ArrowUp,
  add: Plus,
  remove: Minus,
  edit: Pencil,
  alert: CircleAlert,
  message: MessageCircle,
  session: LockKeyhole,
  settings: Settings2,
  calendar: Calendar,
  person: UserRound,
  gift: Gift,
  ban: Ban,
  check: Check,
};

const TONES: Record<EntryTone, string> = {
  brand: "bg-primary text-primary-foreground",
  good: "bg-emerald-700 text-white dark:bg-emerald-400 dark:text-background",
  warn: "bg-amber-600 text-white dark:bg-amber-400 dark:text-background",
  bad: "bg-destructive text-white dark:text-background",
  quiet: "bg-muted text-muted-foreground",
};

/** Una entrada: su ícono sobre la línea, la frase, quién lo hizo, desde dónde (en las sesiones), los cambios, el negocio y la hora. */
function TimelineEntry({ entry, mine }: { entry: AdminAuditLog; mine: boolean }) {
  const look = entryLook(entry);
  const Icon = ICONS[look.icon];
  return (
    <li className="relative grid grid-cols-[2rem_minmax(0,1fr)_auto] gap-x-3 pb-5 last:pb-0 sm:gap-x-4">
      {/* La línea une cada ícono con el siguiente; el último no la lleva. */}
      <span aria-hidden className="absolute top-9 bottom-1 left-4 w-px -translate-x-1/2 bg-border [li:last-child>&]:hidden" />
      <span aria-hidden className={cn("grid size-8 place-items-center rounded-full", TONES[look.tone])}>
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 pt-0.5">
        <p className={cn("text-sm leading-snug font-medium [overflow-wrap:anywhere]", look.tone === "bad" && "text-destructive")}>{entry.summary}</p>
        <p className="mt-0.5 text-xs text-muted-foreground [overflow-wrap:anywhere]">
          {mine ? "Tú" : entry.actorName}
          {entry.businessId && entry.businessName && (
            <>
              {" · "}
              <Link
                to={`/admin/businesses/${entry.businessId}`}
                className="rounded-sm font-medium text-ink outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {entry.businessName}
              </Link>
            </>
          )}
        </p>
        {entry.ip && (
          <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
            {describeUserAgent(entry.userAgent)} · IP {entry.ip}
          </p>
        )}
        <AuditChanges changes={entry.changes ?? []} />
      </div>
      <time dateTime={entry.createdAt} className="pt-1 text-[0.8125rem] text-muted-foreground tabular-nums">
        {formatClockTime(entry.createdAt)}
      </time>
    </li>
  );
}
