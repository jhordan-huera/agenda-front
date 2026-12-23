import { CalendarClock } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/format";
import { addDaysISO } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { ISODate } from "@/types";
import { isDue, type Prospect } from "./prospects";

/** «Hoy», «Mañana», «Atrasado: 20 dic» o «26 dic». */
function whenText(date: ISODate, today: ISODate): string {
  if (date === today) return "Hoy";
  if (date === addDaysISO(today, 1)) return "Mañana";
  const short = formatDate(date, date.slice(0, 4) === today.slice(0, 4) ? "d MMM" : "d MMM yyyy");
  return date < today ? `Atrasado: ${short}` : short;
}

/** Los negocios (spec 075), con su estado y lo que sigue. Toda la fila abre la ficha. */
export function ProspectList({ prospects, today, onOpen }: { prospects: Prospect[]; today: ISODate; onOpen: (prospect: Prospect) => void }) {
  return (
    <ul className="divide-y overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
      {prospects.map((prospect) => {
        const due = isDue(prospect, today);
        return (
          <li key={prospect.row}>
            <button
              type="button"
              onClick={() => onOpen(prospect)}
              className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 px-4 py-3 text-left outline-none hover:bg-muted/50 focus-visible:bg-muted focus-visible:inset-ring-2 focus-visible:inset-ring-ring md:grid-cols-[minmax(0,1.6fr)_9rem_minmax(0,1.2fr)]"
            >
              <span className="min-w-0">
                <span className="block truncate font-semibold">{prospect.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{[prospect.type, prospect.zone].filter(Boolean).join(" · ") || "Sin datos"}</span>
              </span>
              <Badge variant={prospect.status === "Interesado" || prospect.status === "Cliente" ? "default" : "secondary"} className="justify-self-end md:justify-self-start">
                {prospect.status}
              </Badge>
              <span className={cn("col-span-2 flex min-w-0 items-center gap-1.5 text-sm md:col-span-1", due ? "font-medium text-foreground" : "text-muted-foreground")}>
                {(prospect.nextStep || prospect.nextDate) && <CalendarClock className={cn("size-4 shrink-0", due && "text-primary")} aria-hidden />}
                <span className="truncate">
                  {[prospect.nextStep, prospect.nextDate && whenText(prospect.nextDate, today)].filter(Boolean).join(" · ") || "Sin próximo paso"}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
