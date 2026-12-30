import { formatDate, plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ISODate } from "@/types";

const LETTERS = ["L", "M", "M", "J", "V", "S", "D"];

/** La semana sobre el día, en el celular (spec 083): cuántas citas tiene cada uno; al tocarlo, se abre. */
export function WeekStrip({ days, selected, today, counts, onSelect }: { days: ISODate[]; selected: ISODate; today: ISODate; counts: ReadonlyMap<ISODate, number>; onSelect: (day: ISODate) => void }) {
  return (
    <ul className="grid grid-cols-7 gap-0.5 rounded-xl border bg-card p-1" aria-label="Días de la semana">
      {days.map((day, index) => {
        const count = counts.get(day) ?? 0;
        const active = day === selected;
        return (
          <li key={day}>
            <button
              type="button"
              aria-current={active ? "date" : undefined}
              aria-label={`${formatDate(day, "EEEE d 'de' MMMM")}${day === today ? ", hoy" : ""}: ${count ? plural(count, "cita", "citas") : "sin citas"}`}
              onClick={() => onSelect(day)}
              className={cn(
                "flex w-full flex-col items-center gap-0.5 rounded-lg py-1.5 leading-tight outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50",
                active && "bg-primary text-primary-foreground hover:bg-primary",
                !active && day === today && "text-ink",
              )}
            >
              <span className={cn("text-[0.6875rem]", !active && "text-muted-foreground")}>{LETTERS[index]}</span>
              <span className="text-base font-bold tabular-nums">{formatDate(day, "d")}</span>
              <span className={cn("text-[0.6875rem] tabular-nums", !active && "text-muted-foreground")}>{count || "·"}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
