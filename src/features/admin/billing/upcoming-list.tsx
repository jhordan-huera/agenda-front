import { ChevronDown } from "@/components/icons";
import { useId, useState } from "react";
import { Link } from "react-router";
import { formatUsdAmount } from "@/lib/constants/business";
import { plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AdminUpcomingCharge, ISODate } from "@/types";
import { UPCOMING_VISIBLE, upcomingText, upcomingTotal } from "./billing-board";

/**
 * «Próximos cobros» (spec 069, historia 2): cada negocio que se cobra, cuándo es su próximo día de pago y cuánto se
 * espera, con la misma cuenta que el cobro y el email de aviso. Los 5 más cercanos y, si hay más, «Ver los N».
 */
export function UpcomingList({ upcoming, today }: { upcoming: AdminUpcomingCharge[]; today: ISODate }) {
  const [showAll, setShowAll] = useState(false);
  const listId = useId();
  const shown = showAll ? upcoming : upcoming.slice(0, UPCOMING_VISIBLE);

  return (
    <section aria-label="Próximos cobros" className="overflow-hidden rounded-xl bg-card text-card-foreground ring-1 ring-foreground/10">
      <h2 className="flex items-center justify-between gap-3 border-b bg-muted/60 px-4 py-2 text-xs font-semibold text-muted-foreground">
        Próximos cobros
        <span className="tabular-nums">
          {upcoming.length}
          <span className="sr-only"> {upcoming.length === 1 ? "negocio" : "negocios"}</span>
        </span>
      </h2>
      <ul id={listId} className="divide-y">
        {shown.map((item) => (
          <li key={item.business.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-0.5 px-4 py-3">
            <Link to={`/admin/businesses/${item.business.id}`} className="block min-w-0 truncate text-sm font-semibold hover:underline">
              {item.business.name}
            </Link>
            <p className="text-right text-sm font-bold tabular-nums">{formatUsdAmount(item.amount)}</p>
            <p className="text-xs text-muted-foreground">{upcomingText(item.dueDate, today)}</p>
            {item.referralCount > 0 && (
              <p className="text-right text-xs text-muted-foreground">
                {item.amount === 0 ? "Cubierto con recomendaciones" : `con ${plural(item.referralCount, "recomendación", "recomendaciones")}`}
              </p>
            )}
          </li>
        ))}
      </ul>
      {upcoming.length > UPCOMING_VISIBLE && (
        <button
          type="button"
          aria-expanded={showAll}
          aria-controls={listId}
          onClick={() => setShowAll((value) => !value)}
          className="flex min-h-10 w-full cursor-pointer items-center gap-1.5 border-t px-4 py-2 text-left text-xs text-muted-foreground transition-colors outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
        >
          {showAll ? `Ver sólo los ${UPCOMING_VISIBLE} más cercanos` : `Ver los ${upcoming.length}`}
          <ChevronDown aria-hidden className={cn("size-3.5", showAll && "rotate-180")} />
        </button>
      )}
      <div className="flex items-baseline justify-between gap-3 border-t bg-muted/60 px-4 py-2.5">
        <span className="text-xs text-muted-foreground">Total esperado, con las mensualidades de hoy</span>
        <span className="text-sm font-bold tabular-nums">{formatUsdAmount(upcomingTotal(upcoming))}</span>
      </div>
    </section>
  );
}
