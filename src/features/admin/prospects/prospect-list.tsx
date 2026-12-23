import { CalendarClock } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/format";
import { addDaysISO } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { ISODate, ProspectOptions } from "@/types";
import { CopyPhone } from "./copy-phone";
import { groupProspects, isDue, type Prospect } from "./prospects";

/** «Hoy», «Mañana», «Atrasado: 20 dic» o «26 dic». */
function whenText(date: ISODate, today: ISODate): string {
  if (date === today) return "Hoy";
  if (date === addDaysISO(today, 1)) return "Mañana";
  const short = formatDate(date, date.slice(0, 4) === today.slice(0, 4) ? "d MMM" : "d MMM yyyy");
  return date < today ? `Atrasado: ${short}` : short;
}

interface ProspectListProps {
  prospects: Prospect[];
  options: ProspectOptions;
  today: ISODate;
  onOpen: (prospect: Prospect) => void;
}

/** Los negocios (specs 075 y 076) por lo que toca hacer: los de hoy, los que tienen fecha, los demás y los cerrados. */
export function ProspectList({ prospects, options, today, onOpen }: ProspectListProps) {
  return (
    <div className="@container overflow-hidden rounded-xl bg-card text-card-foreground ring-1 ring-foreground/10">
      {groupProspects(prospects, today, options).map((group) => (
        <section key={group.title} aria-label={group.title} className="border-b last:border-b-0">
          <h2 className="flex items-center justify-between gap-3 border-b bg-muted/60 px-4 py-2 text-xs font-semibold text-muted-foreground">
            {group.title}
            <span className="tabular-nums">
              {group.prospects.length}
              <span className="sr-only"> {group.prospects.length === 1 ? "negocio" : "negocios"}</span>
            </span>
          </h2>
          <ul className="divide-y">
            {group.prospects.map((prospect) => (
              <ProspectRow key={prospect.row} prospect={prospect} options={options} today={today} onOpen={onOpen} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Toda la fila abre la ficha: el botón es el nombre, estirado por debajo del celular, que se copia. */
function ProspectRow({ prospect, options, today, onOpen }: { prospect: Prospect; options: ProspectOptions; today: ISODate; onOpen: (prospect: Prospect) => void }) {
  const when = prospect.nextDate && whenText(prospect.nextDate, today);
  const due = isDue(prospect, today, options);
  const highlighted = options.statuses.some((status) => status.highlighted && status.name === prospect.status);
  return (
    <li className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-muted/40 @3xl:grid-cols-[minmax(0,1.5fr)_9.5rem_8rem_minmax(0,1fr)] @3xl:py-2.5">
      <div className="min-w-0 @max-3xl:col-span-2">
        <button
          type="button"
          onClick={() => onOpen(prospect)}
          className="max-w-full cursor-pointer text-left text-sm font-semibold [overflow-wrap:anywhere] outline-none after:absolute after:inset-0 focus-visible:after:inset-ring-2 focus-visible:after:inset-ring-ring"
        >
          {prospect.name}
        </button>
        <p className="truncate text-xs text-muted-foreground">{[prospect.type, prospect.zone].filter(Boolean).join(" · ") || "Sin especialidad ni zona"}</p>
      </div>
      <CopyPhone prospect={prospect} className="relative z-10" />
      <div className="flex flex-col items-end gap-1 @3xl:items-start">
        <PriorityMark priority={prospect.priority} priorities={options.priorities} />
        <Badge variant={highlighted ? "default" : "secondary"}>{prospect.status}</Badge>
      </div>
      {prospect.nextStep || when ? (
        <p className={cn("flex min-w-0 items-start gap-1.5 text-sm @max-3xl:col-span-2", due ? "font-medium" : "text-muted-foreground")}>
          <CalendarClock className={cn("mt-0.5 size-4 shrink-0", due && "text-primary")} aria-hidden />
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {prospect.nextStep}
            {prospect.nextStep && when && <span className="@3xl:hidden"> · </span>}
            {when && <span className="@3xl:block @3xl:text-xs">{when}</span>}
          </span>
        </p>
      ) : (
        <p className="line-clamp-2 text-xs text-muted-foreground @max-3xl:col-span-2 @max-3xl:line-clamp-1">{prospect.notes.charAt(0).toUpperCase() + prospect.notes.slice(1)}</p>
      )}
    </li>
  );
}

/** Quién es más probable que compre: la primera de la lista resalta, la última apenas se ve. */
function PriorityMark({ priority, priorities }: { priority: string | null; priorities: string[] }) {
  if (!priority) return null;
  return (
    <span className={cn("text-xs", priority === priorities[0] ? "font-semibold text-primary" : priority === priorities.at(-1) ? "text-muted-foreground" : "font-medium text-foreground")}>
      Prioridad {priority.toLowerCase()}
    </span>
  );
}
