import { ArrowRight } from "@/components/icons";
import { Link } from "react-router";
import { formatUsdAmount } from "@/lib/constants/business";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PlatformBilling } from "@/types";
import { useAdminChartColors } from "../admin-chart-colors";
import { longMonth, shortMonth, shortUsd } from "./overview";
import { Panel, PANEL_LINK } from "./panel";

/** «Cobrado por mes» (spec 080): seis columnas con su cifra encima, el mes actual en el color lleno, y el próximo cobro. */
export function PaidPanel({ paid, next, className }: { paid: NonNullable<PlatformBilling["paid"]>; next: PlatformBilling["next"]; className?: string }) {
  const { colors } = useAdminChartColors();
  const max = Math.max(...paid.byMonth.map(({ amount }) => amount));
  return (
    <Panel
      id="cobrado"
      title="Cobrado por mes"
      className={className}
      aside={
        <Link to="/admin/billing" className={PANEL_LINK}>
          Cobros <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      }
    >
      {max === 0 ? (
        <p className="my-auto py-8 text-center text-muted-foreground">Cuando confirmes un pago, aparece aquí.</p>
      ) : (
        <ul className="mt-4 grid min-h-44 flex-1 grid-cols-6">
          {paid.byMonth.map(({ month, amount }, index) => {
            const current = index === paid.byMonth.length - 1;
            return (
              <li key={month} className="flex min-w-0 flex-col items-center">
                <span className="sr-only">
                  {longMonth(month)}: {formatUsdAmount(amount)}
                </span>
                <span aria-hidden className="flex w-full flex-1 flex-col items-center justify-end border-b">
                  <span className={cn("mb-1 text-[0.6875rem] whitespace-nowrap tabular-nums", current ? "font-bold" : "text-muted-foreground")}>{shortUsd(amount)}</span>
                  {/* La altura es una parte de lo que queda sobre la columna (1,5rem para su cifra). */}
                  <span
                    className="w-3/5 max-w-7 rounded-t-[4px]"
                    style={{ height: amount > 0 ? `max(3px, calc((100% - 1.5rem) * ${amount / max}))` : 0, backgroundColor: current ? colors.series : colors.soft }}
                  />
                </span>
                <span aria-hidden className={cn("mt-1.5 text-xs", current ? "font-semibold" : "text-muted-foreground")}>
                  {shortMonth(month)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {next && (
        <p className="mt-3.5 flex items-center justify-between gap-3 border-t pt-2.5">
          <span className="min-w-0">
            <span className="block text-xs text-muted-foreground">Próximo cobro, el {formatDate(next.dueDate, "d 'de' MMMM")}</span>
            <span className="block truncate font-medium">{next.business.name}</span>
          </span>
          <span className="shrink-0 font-semibold tabular-nums">{formatUsdAmount(next.amount)}</span>
        </p>
      )}
    </Panel>
  );
}
