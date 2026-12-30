import { ArrowRight } from "@/components/icons";
import { useAdminCalendarDay } from "@/hooks/queries/use-admin";
import { capitalize, formatDate, plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AdminCalendarFilters, ISODate } from "@/types";
import { HERO_CARD } from "../overview/hero";

const SHOWN = 4;

interface DayHeroProps {
  date: ISODate;
  today: ISODate;
  /** Sus citas, que ya se saben por el calendario. */
  appointments: number;
  filters: AdminCalendarFilters;
  onOpen: () => void;
  className?: string;
}

/** La tarjeta grande del calendario (spec 081): un día y sus negocios con más citas. Lo demás, en su panel. */
export function DayHero({ date, today, appointments, filters, onOpen, className }: DayHeroProps) {
  const day = useAdminCalendarDay(appointments > 0 ? { date, hour: null } : null, filters);
  const businesses = (day.data?.businesses ?? []).filter((business) => business.appointments > 0);
  const max = Math.max(...businesses.map((business) => business.appointments), 1);
  return (
    <section aria-labelledby="day-title" className={cn(HERO_CARD, className)}>
      <h2 id="day-title" className="text-sm font-medium">
        {capitalize(formatDate(date, "EEEE d 'de' MMMM"))}
        {date === today && " · hoy"}
      </h2>
      <p className="mt-1 text-3xl leading-tight font-extrabold tracking-[-0.03em] tabular-nums">{appointments > 0 ? plural(appointments, "cita", "citas") : "Sin citas"}</p>
      {/* Mientras llegan los negocios, su sitio: lo de abajo no salta. */}
      {appointments > 0 && (
        <ul className="mt-4 min-h-32 space-y-3 text-[0.8125rem]">
          {businesses.slice(0, SHOWN).map((business) => (
            <li key={business.id}>
              <p className="flex items-baseline justify-between gap-3">
                <span className="line-clamp-2 min-w-0 [overflow-wrap:anywhere]">{business.name}</span>
                <span className="font-bold tabular-nums">{business.appointments}</span>
              </p>
              <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-hero-foreground/20">
                <span className="panel-grow-x block h-full rounded-full bg-hero-foreground" style={{ width: `${(business.appointments / max) * 100}%` }} />
              </span>
            </li>
          ))}
          {day.isError && <li className="text-hero-foreground/85">No se pudieron cargar los negocios.</li>}
        </ul>
      )}
      {appointments > 0 && (
        <button
          type="button"
          onClick={onOpen}
          className="mt-auto inline-flex w-fit cursor-pointer items-center gap-1 rounded-md pt-4 text-xs font-semibold outline-none hover:underline focus-visible:ring-3 focus-visible:ring-hero-foreground/60"
        >
          {businesses.length > SHOWN ? `Ver los ${businesses.length} negocios` : "Ver el detalle"} <ArrowRight className="size-3.5" aria-hidden />
        </button>
      )}
    </section>
  );
}
