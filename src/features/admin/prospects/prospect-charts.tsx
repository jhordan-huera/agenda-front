import type { ReactNode } from "react";
import { useAdminChartColors } from "../admin-chart-colors";
import { ChartLegend } from "../chart-parts";
import { ColumnsChart } from "../columns-chart";
import { Panel } from "../overview/panel";
import { MIN_WROTE, type ProspectFigures } from "./prospect-figures";

const Empty = ({ children }: { children: ReactNode }) => <p className="my-auto py-8 text-center text-muted-foreground">{children}</p>;

/** «Tu embudo» (spec 081): cuántos hay en cada estado, en el orden configurado. */
export function FunnelPanel({ figures: { statuses, replies }, className }: { figures: ProspectFigures; className?: string }) {
  const { colors } = useAdminChartColors();
  const max = Math.max(...statuses.map(({ count }) => count), 1);
  return (
    <Panel id="embudo" title="Tu embudo" className={className} aside={replies.percent !== null && <span className="shrink-0 text-xs text-muted-foreground tabular-nums">Responde el {replies.percent} %</span>}>
      <ul className="mt-4 flex flex-1 flex-col justify-around gap-2">
        {statuses.map(({ name, count, lost }) => (
          <li key={name} className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)] items-center gap-3">
            <span className="truncate text-right text-[0.8125rem] text-muted-foreground" title={name}>
              {name}
            </span>
            {/* El sitio de la cifra se descuenta de la barra: la más larga no la empuja fuera. */}
            <span className="flex items-center gap-2">
              <span
                aria-hidden
                className="panel-grow-x h-6 min-w-1 shrink-0 rounded-[5px]"
                style={{ width: `calc((100% - 2.75rem) * ${count / max})`, backgroundColor: lost ? colors.previous : colors.series }}
              />
              <span className="font-bold tabular-nums">{count}</span>
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** «Mensajes por semana» (spec 081): a cuántos negocios se escribió y cuántos de ellos han respondido. */
export function WeeksPanel({ figures: { weeks }, className }: { figures: ProspectFigures; className?: string }) {
  const { colors } = useAdminChartColors();
  return (
    <Panel id="semanas" title="Mensajes por semana" className={className}>
      {weeks.every(({ value }) => value === 0) ? (
        <Empty>Cuando escribas a un negocio, aparece aquí.</Empty>
      ) : (
        <>
          <div className="mt-1">
            <ChartLegend
              items={[
                { label: "Negocios a los que escribiste", color: colors.soft, square: true },
                { label: "Respondieron", color: colors.series, square: true },
              ]}
            />
          </div>
          <ColumnsChart columns={weeks} className="mt-3 min-h-40" />
        </>
      )}
    </Panel>
  );
}

/** «Dónde responden más» (spec 081): las especialidades con suficientes mensajes. */
export function RepliesPanel({ figures: { types }, className }: { figures: ProspectFigures; className?: string }) {
  const { colors } = useAdminChartColors();
  return (
    <Panel id="respuestas" title="Dónde responden más" className={className}>
      {types.length === 0 ? (
        <Empty>Sale cuando le hayas escrito a {MIN_WROTE} negocios de una especialidad.</Empty>
      ) : (
        <ul className="mt-4 space-y-3.5">
          {types.map(({ type, percent, wrote, replied }) => (
            <li key={type}>
              <p className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate font-medium">{type}</span>
                <span className="shrink-0 whitespace-nowrap tabular-nums">
                  <span className="mr-1.5 text-xs text-muted-foreground">
                    {replied} de {wrote}
                  </span>
                  <span className="font-bold">{percent} %</span>
                </span>
              </p>
              <span aria-hidden className="mt-1.5 block h-2 overflow-hidden rounded-full bg-muted">
                <span className="panel-grow-x block h-full rounded-full" style={{ width: `${percent}%`, backgroundColor: colors.series }} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
