import { Check } from "@/components/icons";
import { useId } from "react";
import { formatUsdAmount } from "@/lib/constants/business";
import { plural } from "@/lib/format";
import type { AdminUpcomingCharge, AnalyticsMonth, ISODate } from "@/types";
import { monthName, nextChargeText } from "./billing-board";

interface SettledCardProps {
  month: AnalyticsMonth;
  isCurrentMonth: boolean;
  paidAmount: number;
  paidCount: number;
  upcoming: AdminUpcomingCharge[];
  today: ISODate;
}

/**
 * Sin nada por revisar, atrasado ni por pagar (spec 069, historia 1): en lugar de la franja, una sola tarjeta que lo
 * dice, con lo cobrado en el mes como cifra principal y los tres estados en cero en una línea pequeña que no filtra.
 */
export function SettledCard({ month, isCurrentMonth, paidAmount, paidCount, upcoming, today }: SettledCardProps) {
  const titleId = useId();
  const name = monthName(month, today);
  const summary = isCurrentMonth ? ["Nadie debe nada.", nextChargeText(upcoming, today)].filter(Boolean).join(" ") : `No quedó nada por cobrar de ${name}.`;

  return (
    <section aria-labelledby={titleId} className="overflow-hidden rounded-xl bg-card text-card-foreground ring-1 ring-foreground/10">
      <div className="flex flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between md:px-5 md:py-5">
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-confirmed/10 text-confirmed">
            <Check className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-bold tracking-tight">
              {isCurrentMonth ? "Todo al día" : `Todo cobrado en ${name}`}
            </h2>
            <p className="text-sm text-muted-foreground">{summary}</p>
          </div>
        </div>
        <div className="shrink-0 max-sm:pl-[3.25rem] sm:text-right">
          <p className="text-xs text-muted-foreground">Cobrado en {name}</p>
          {paidCount > 0 ? (
            <>
              <p className="text-2xl leading-tight font-bold tracking-tight tabular-nums">{formatUsdAmount(paidAmount)}</p>
              <p className="text-xs text-muted-foreground tabular-nums">{plural(paidCount, "cobro", "cobros")}</p>
            </>
          ) : (
            <p className="text-lg leading-8 text-muted-foreground">{isCurrentMonth ? "Todavía nada" : "Nada"}</p>
          )}
        </div>
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-0.5 border-t px-4 py-2.5 text-xs text-muted-foreground md:px-5">
        {["Por revisar", "Atrasado", "Por pagar"].map((label) => (
          <span key={label} className="whitespace-nowrap">
            {label}: <span className="text-foreground">nada</span>
          </span>
        ))}
      </p>
    </section>
  );
}
