import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { BusinessPatients } from "@/types";
import { formatCount, formatRate } from "../analytics-format";
import { growDelay } from "../analytics-motion";
import { averageOf, rankBusinesses, share } from "./patients-view";

const HEAD = "px-3 py-2.5 text-right text-xs font-medium whitespace-nowrap text-muted-foreground";
const CELL = "px-3 py-2.5 text-right tabular-nums";

/** Una cifra de dinero con su barra, comparada con la mayor. */
function MoneyBar({ value, max, currency, index }: { value: number | null; max: number; currency: string; index: number }) {
  return (
    <div className="flex items-center justify-end gap-3">
      <div aria-hidden className="h-2 w-16 rounded-full bg-muted sm:w-24">
        <div className="panel-grow-x h-full rounded-full bg-primary" style={{ width: `${((value ?? 0) / Math.max(max, 1)) * 100}%`, ["--delay" as string]: growDelay(index) }} />
      </div>
      <span className="min-w-16 font-semibold">{value === null ? "—" : formatCurrency(value, currency)}</span>
    </div>
  );
}

/** Cada negocio en una fila (spec 084), de más a menos ganado; tocar su nombre deja toda la pestaña con lo suyo. En el celular, tarjetas. */
export function PatientsTable({ businesses, selected, onSelect }: { businesses: BusinessPatients[]; selected: string | null; onSelect: (id: string | null) => void }) {
  const rows = rankBusinesses(businesses);
  const maxRevenue = Math.max(0, ...rows.map((business) => business.figures?.revenue ?? 0));
  const maxAverage = Math.max(0, ...rows.map((business) => (business.figures && averageOf(business.figures)) ?? 0));
  return (
    <div className="table-cards relative overflow-x-auto">
      <table className="w-full min-w-[52rem] border-separate border-spacing-0 text-sm">
        <caption className="sr-only">Pacientes e ingresos de cada negocio, de más a menos ganado</caption>
        <thead>
          <tr className="bg-muted/60 [&>th]:border-b">
            <th scope="col" className={cn(HEAD, "text-left")}>
              Negocio
            </th>
            {["Ganado", "Por cita", "Atendidas", "Registrados", "Han vuelto", "Online"].map((title) => (
              <th key={title} scope="col" className={HEAD}>
                {title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((business, index) => {
            const { figures, currency } = business;
            const active = business.id === selected;
            return (
              <tr key={business.id} className={cn("[&>*]:border-b [&>*]:border-border/60 hover:[&>*]:bg-muted/40", active && "[&>*]:bg-accent")}>
                <th scope="row" className="px-3 py-2 text-left font-normal">
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelect(active ? null : business.id)}
                    className="rounded-sm text-left font-semibold [overflow-wrap:anywhere] outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {business.name}
                    <span className="sr-only">{active ? ". Ver todos los negocios" : ". Ver sólo este negocio"}</span>
                  </button>
                </th>
                <td data-label="Ganado" className={CELL}>
                  <MoneyBar value={figures?.revenue ?? 0} max={maxRevenue} currency={currency} index={index} />
                </td>
                <td data-label="Por cita" className={CELL}>
                  <MoneyBar value={figures && averageOf(figures)} max={maxAverage} currency={currency} index={index} />
                </td>
                <td data-label="Citas atendidas" className={CELL}>
                  {formatCount(figures?.completed ?? 0)}
                </td>
                <td data-label="Pacientes registrados" className={CELL}>
                  {formatCount(business.registered)}
                </td>
                <td data-label="Han vuelto" className={CELL}>
                  <span>
                    {formatCount(figures?.returned ?? 0)} <span className="text-muted-foreground">de {formatCount(figures?.attended ?? 0)}</span>
                  </span>
                </td>
                <td data-label="Reservas online" className={CELL}>
                  {formatRate(share(figures?.online ?? 0, figures?.booked ?? 0))}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
