import { Check } from "@/components/icons";
import type { ReactNode } from "react";
import { formatUsdAmount } from "@/lib/constants/business";
import type { AdminBillingList, ISODate } from "@/types";
import { useAdminChartColors } from "../admin-chart-colors";
import { Panel } from "../overview/panel";
import { SplitBar } from "../split-bar";
import { figuresOf, isSettled, monthName, nextChargeText, upcomingTotal, type FigureKey } from "./billing-board";

/** Lo atrasado en rojo y lo que espera tu revisión en ámbar; los otros dos, de la paleta. */
const STATUS_COLORS: Partial<Record<FigureKey, string>> = { review: "var(--color-amber-500)", late: "var(--destructive)" };
const ORDER: FigureKey[] = ["paid", "review", "late", "due"];

/** Cómo va el mes (spec 081): el dinero en cada estado o «Todo al día», quién paga a tiempo y lo que se espera. */
export function MonthPanel({ list, month, isCurrentMonth, today }: { list: AdminBillingList; month: string; isCurrentMonth: boolean; today: ISODate }) {
  const { colors } = useAdminChartColors();
  const figures = figuresOf(list);
  const name = monthName(month, today);
  const { onTime, upcoming } = list;
  return (
    <Panel id="mes" title={isCurrentMonth ? "Este mes" : `En ${name}`} className="@container">
      {isSettled(list) ? (
        <div className="mt-4 flex items-start gap-3">
          <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-confirmed/10 text-confirmed">
            <Check className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-lg leading-tight font-bold tracking-tight">{isCurrentMonth ? "Todo al día" : "Todo cobrado"}</p>
            <p className="mt-1 text-muted-foreground">{isCurrentMonth ? ["Nadie debe nada.", nextChargeText(upcoming, today)].filter(Boolean).join(" ") : `No quedó nada por cobrar de ${name}.`}</p>
          </div>
        </div>
      ) : (
        <SplitBar
          className="mt-4"
          parts={ORDER.map((key) => {
            const { label, amount } = figures.find((figure) => figure.key === key)!;
            return { key, label, value: amount, text: formatUsdAmount(amount), color: STATUS_COLORS[key] ?? (key === "paid" ? colors.series : colors.soft) };
          })}
        />
      )}
      {((onTime && onTime.total > 0) || upcoming.length > 0) && (
        <div className="mt-auto">
          <dl className="mt-5 space-y-2.5 border-t pt-3.5">
            {onTime && onTime.total > 0 && (
              <Line label="Pagados a tiempo, en 6 meses">
                {onTime.count} de {onTime.total}
              </Line>
            )}
            {upcoming.length > 0 && <Line label="Próximos cobros">{formatUsdAmount(upcomingTotal(upcoming))}</Line>}
          </dl>
        </div>
      )}
    </Panel>
  );
}

const Line = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex items-baseline justify-between gap-3">
    <dt className="text-xs text-muted-foreground">{label}</dt>
    <dd className="shrink-0 font-bold tabular-nums">{children}</dd>
  </div>
);
