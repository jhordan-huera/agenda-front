import { formatUsdAmount } from "@/lib/constants/business";
import { cn } from "@/lib/utils";
import type { AnalyticsMonth, ISODate, PaidMonths } from "@/types";
import { ColumnsChart } from "../columns-chart";
import { ChangeChip } from "../overview/change-chip";
import { HERO_CARD } from "../overview/hero";
import { paidColumns, usd } from "../overview/overview";
import { monthName } from "./billing-board";

interface PaidHeroProps {
  month: AnalyticsMonth;
  isCurrentMonth: boolean;
  /** Lo cobrado en el mes elegido. */
  amount: number;
  /** Los seis meses; una API anterior no los trae. */
  paid: PaidMonths | undefined;
  today: ISODate;
  className?: string;
}

/** La tarjeta grande de «Cobros» (spec 081): lo cobrado en el mes elegido y en los cinco anteriores. */
export function PaidHero({ month, isCurrentMonth, amount, paid, today, className }: PaidHeroProps) {
  const name = monthName(month, today);
  const total = paid && Math.round(paid.byMonth.reduce((sum, item) => sum + item.amount * 100, 0)) / 100;
  return (
    <section aria-labelledby="paid-title" className={cn(HERO_CARD, className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 id="paid-title" className="text-sm font-medium">
            Cobrado en {name}
          </h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="text-4xl leading-none font-extrabold tracking-[-0.05em] tabular-nums sm:text-5xl">{usd(amount)}</span>
            {paid && (paid.current > 0 || paid.previous > 0) && <ChangeChip pair={paid} onHero />}
          </p>
          {paid && (
            <p className="mt-2 text-xs text-hero-foreground/85">
              {formatUsdAmount(paid.previous)} {isCurrentMonth ? "en los mismos días del mes pasado" : "el mes anterior"}
            </p>
          )}
        </div>
        {total !== undefined && total > 0 && <span className="rounded-full bg-hero-foreground/15 px-3 py-1 text-xs font-semibold whitespace-nowrap tabular-nums">6 meses: {usd(total)}</span>}
      </div>
      {paid &&
        (total === 0 ? (
          <p className="my-auto py-10 text-center text-sm text-hero-foreground/85">Cuando confirmes un pago, aparece aquí.</p>
        ) : (
          <ColumnsChart columns={paidColumns(paid)} onHero className="mt-4 min-h-40" />
        ))}
    </section>
  );
}
