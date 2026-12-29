import { ChevronDown } from "@/components/icons";
import { useId, useState } from "react";
import { Link } from "react-router";
import { formatUsdAmount } from "@/lib/constants/business";
import { plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AdminUpcomingCharge, ISODate } from "@/types";
import { Panel } from "../overview/panel";
import { UPCOMING_VISIBLE, upcomingText, upcomingTotal } from "./billing-board";

/**
 * «Próximos cobros» (specs 069 y 081): una tarjeta por negocio que se cobra, con su próximo día de pago y cuánto se espera, con la misma
 * cuenta que el cobro y el email de aviso. Los 6 más cercanos y, si hay más, «Ver los N».
 */
export function UpcomingList({ upcoming, today }: { upcoming: AdminUpcomingCharge[]; today: ISODate }) {
  const [showAll, setShowAll] = useState(false);
  const listId = useId();
  const shown = showAll ? upcoming : upcoming.slice(0, UPCOMING_VISIBLE);

  return (
    <Panel
      id="proximos"
      title="Próximos cobros"
      aside={
        <span className="text-xs text-muted-foreground">
          Total esperado <span className="text-sm font-bold whitespace-nowrap text-foreground tabular-nums">{formatUsdAmount(upcomingTotal(upcoming))}</span>
        </span>
      }
    >
      <ul id={listId} className="mt-3.5 grid grid-cols-1 gap-2.5 @[34rem]:grid-cols-2 @[52rem]:grid-cols-3">
        {shown.map((item) => {
          const { day, left } = upcomingText(item.dueDate, today);
          return (
            <li key={item.business.id} className="relative flex min-w-0 flex-col gap-1 rounded-lg px-3.5 py-3 ring-1 ring-foreground/10 hover:ring-foreground/25">
              <p className="flex items-baseline justify-between gap-3">
                <span className="font-bold text-ink">{day}</span>
                {left && <span className="text-xs text-muted-foreground">{left}</span>}
              </p>
              <Link
                to={`/admin/businesses/${item.business.id}`}
                className="line-clamp-2 font-medium [overflow-wrap:anywhere] outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
              >
                {item.business.name}
              </Link>
              <p className="flex items-baseline justify-between gap-3">
                <span className="font-bold tabular-nums">{formatUsdAmount(item.amount)}</span>
                {item.referralCount > 0 && (
                  <span className="min-w-0 text-right text-xs text-muted-foreground">
                    {item.amount === 0 ? "Cubierto con recomendaciones" : `con ${plural(item.referralCount, "recomendación", "recomendaciones")}`}
                  </span>
                )}
              </p>
            </li>
          );
        })}
      </ul>
      {upcoming.length > UPCOMING_VISIBLE && (
        <button
          type="button"
          aria-expanded={showAll}
          aria-controls={listId}
          onClick={() => setShowAll((value) => !value)}
          className="mt-2 flex min-h-10 w-fit cursor-pointer items-center gap-1.5 rounded-sm text-xs font-semibold text-ink outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {showAll ? `Ver sólo los ${UPCOMING_VISIBLE} más cercanos` : `Ver los ${upcoming.length}`}
          <ChevronDown aria-hidden className={cn("size-3.5", showAll && "rotate-180")} />
        </button>
      )}
      <p className="mt-3 text-xs text-muted-foreground">Con las mensualidades de hoy.</p>
    </Panel>
  );
}
