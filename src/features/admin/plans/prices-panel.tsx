import { Pencil } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { formatUsdAmount } from "@/lib/constants/business";
import type { PlanPrices } from "@/types";
import { Panel } from "../overview/panel";

/** Los precios de las mensualidades, para leerlos (spec 081); «Editar» abre su formulario. */
export function PricesPanel({ prices, onEdit }: { prices: PlanPrices; onEdit: () => void }) {
  const rows = [
    ["Pro", formatUsdAmount(prices.proPrice)],
    ["Business", formatUsdAmount(prices.businessPrice)],
    ["Agendas incluidas", String(prices.businessIncludedAgendas)],
    ["Cada agenda más", formatUsdAmount(prices.businessExtraAgendaPrice)],
  ];
  return (
    <Panel
      id="precios"
      title="Precios"
      aside={
        <Button variant="outline" size="sm" onClick={onEdit}>
          <Pencil /> Editar
        </Button>
      }
    >
      <dl className="mt-3 grid grid-cols-1 gap-x-8 @xs:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-3 border-b py-2.5">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-auto pt-3 text-xs text-muted-foreground">Un cambio vale desde el siguiente cobro de cada negocio.</p>
    </Panel>
  );
}
