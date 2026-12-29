import { ArrowRight } from "@/components/icons";
import { Link } from "react-router";
import { formatUsdAmount } from "@/lib/constants/business";
import { formatDate } from "@/lib/format";
import type { PaidMonths, PlatformBilling } from "@/types";
import { ColumnsChart } from "../columns-chart";
import { paidColumns } from "./overview";
import { Panel, PANEL_LINK } from "./panel";

/** «Cobrado por mes» (spec 080): seis columnas con su cifra encima, el mes actual en el color lleno, y el próximo cobro. */
export function PaidPanel({ paid, next, className }: { paid: PaidMonths; next: PlatformBilling["next"]; className?: string }) {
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
      {paid.byMonth.every(({ amount }) => amount === 0) ? (
        <p className="my-auto py-8 text-center text-muted-foreground">Cuando confirmes un pago, aparece aquí.</p>
      ) : (
        <ColumnsChart columns={paidColumns(paid)} className="mt-4" />
      )}
      {next && (
        <div className="mt-3.5 border-t pt-2.5">
          <p className="flex items-baseline justify-between gap-3">
            <span className="text-xs text-muted-foreground">Próximo: {formatDate(next.dueDate, "d 'de' MMMM")}</span>
            <span className="shrink-0 font-semibold tabular-nums">{formatUsdAmount(next.amount)}</span>
          </p>
          <p className="line-clamp-2 font-medium [overflow-wrap:anywhere]">{next.business.name}</p>
        </div>
      )}
    </Panel>
  );
}
