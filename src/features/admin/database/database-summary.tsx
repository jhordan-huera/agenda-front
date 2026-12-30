import { CircleAlert, CircleCheck, CircleX } from "@/components/icons";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { DatabaseStats } from "@/types";
import { useAdminChartColors } from "../admin-chart-colors";
import { Panel } from "../overview/panel";
import { formatBytes, isSectionError, levelOf } from "./database-format";
import { SectionError } from "./database-parts";
import { cleanedTables, plainLabel, rhythmOf } from "./rhythm";
import { SizeHero } from "./size-hero";

const SHOWN = 5;

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex items-baseline justify-between gap-3">
    <dt className="text-xs text-muted-foreground">{label}</dt>
    <dd className="text-right font-bold tabular-nums">{children}</dd>
  </div>
);

function RhythmPanel({ stats }: { stats: DatabaseStats }) {
  const { files, maintenance } = stats;
  const days = isSectionError(stats.history) ? 0 : stats.history.length;
  const rhythm = rhythmOf(stats.projection, days);
  return (
    <Panel id="ritmo" title="A este ritmo">
      <p className="mt-3 text-2xl leading-tight font-extrabold tracking-[-0.03em]">{rhythm.title}</p>
      <p className="mt-1 text-muted-foreground">{rhythm.detail}</p>
      <dl className="mt-auto space-y-2.5 pt-5">
        {rhythm.bytesPerMonth !== null && <Row label="Crece al mes">+{formatBytes(rhythm.bytesPerMonth)}</Row>}
        {files && !isSectionError(files) && (
          <Row label="Archivos, aparte">
            {formatBytes(files.totalBytes)} de {formatBytes(files.limitBytes)}
          </Row>
        )}
        {!isSectionError(maintenance) && (
          <Row label="Conexiones">
            {maintenance.connections.total} de {maintenance.connections.max}
          </Row>
        )}
      </dl>
    </Panel>
  );
}

const ADVICE = {
  ok: { icon: CircleCheck, tone: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300", title: "Bien: no tienes que hacer nada", text: "Hay sitio de sobra en el plan de Supabase." },
  warn: { icon: CircleAlert, tone: "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300", title: "Pasa del 70 % del plan", text: "Mira qué ocupa más y piensa en un plan mayor de Supabase." },
  bad: { icon: CircleX, tone: "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300", title: "Pasa del 90 % del plan", text: "Al llegar al tope, Supabase puede dejarla en sólo lectura. Toca pasar a un plan mayor." },
};

/** Lo primero de «Base de datos» (spec 081): cuánto ocupa, cuándo se llenaría, qué ocupa más y qué se borra solo. */
export function DatabaseSummary({ stats }: { stats: DatabaseStats }) {
  const { colors } = useAdminChartColors();
  const { size, tables } = stats;
  const advice = isSectionError(size) ? null : ADVICE[levelOf(size.sizeBytes / size.limitBytes)];
  const top = isSectionError(tables) ? [] : tables.app.slice(0, SHOWN);
  const max = top[0]?.totalBytes ?? 1;
  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:gap-4 @[46rem]:grid-cols-[1.7fr_1fr]">
        <SizeHero stats={stats} />
        <RhythmPanel stats={stats} />
      </div>
      {advice && (
        <p className="panel-rise flex items-center gap-3 rounded-xl bg-card px-4 py-3.5 text-sm ring-1 ring-foreground/10 sm:px-5">
          <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-lg", advice.tone)}>
            <advice.icon className="size-[18px]" />
          </span>
          <span className="min-w-0">
            <span className="block font-bold">{advice.title}</span>
            <span className="block text-muted-foreground">{advice.text}</span>
          </span>
        </p>
      )}
      <div className="grid grid-cols-1 gap-3 sm:gap-4 @[46rem]:grid-cols-[1.4fr_1fr]">
        <Panel id="ocupa" title="Qué ocupa más">
          {isSectionError(tables) ? (
            <div className="mt-4">
              <SectionError message={tables.error} />
            </div>
          ) : (
            <ul className="mt-4 space-y-3.5">
              {top.map((table) => (
                <li key={table.name}>
                  <p className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0">{table.label ? plainLabel(table.label) : table.name}</span>
                    <span className="shrink-0 font-bold tabular-nums">{formatBytes(table.totalBytes)}</span>
                  </p>
                  <span aria-hidden className="mt-1.5 block h-2 overflow-hidden rounded-full bg-muted">
                    <span className="panel-grow-x block h-full rounded-full" style={{ width: `${(table.totalBytes / max) * 100}%`, backgroundColor: colors.series }} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel id="limpieza" title="Se borra solo">
          {isSectionError(tables) ? (
            <p className="my-auto py-8 text-center text-muted-foreground">No se pudo leer ahora.</p>
          ) : (
            <ul className="mt-2 divide-y">
              {cleanedTables(tables, SHOWN).map(({ name, label, rule }) => (
                <li key={name} className="py-2.5">
                  <p className="font-medium">{label}</p>
                  <p className="text-xs text-muted-foreground">{rule}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
