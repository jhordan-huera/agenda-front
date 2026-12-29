import { ChevronRight } from "@/components/icons";
import { Fragment, useId, useState } from "react";
import { Link } from "react-router";
import { formatCurrency, plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DayOfWeek } from "@/types";
import { dayName, formatCount, formatRate, hourLabel, RATE_KEYS, RATE_LABELS } from "./analytics-format";
import { FewDataTag, HealthBadge } from "./analytics-parts";
import type { TypeRow } from "./analytics-view";

/** «mié» en la fila; el nombre entero al abrirla. */
const shortDay = (day: DayOfWeek) => dayName(day).slice(0, 3).toLowerCase();
const STICKY = "sticky left-0 z-10 bg-card shadow-[inset_-1px_0_0_var(--border)]";
const HEAD = "px-3 py-2.5 align-bottom text-xs font-medium text-muted-foreground";

/** El valor típico de una tasa, en la fila: «25 %» o «—» (con pocos datos no hay). */
function TypicalRates({ row }: { row: TypeRow }) {
  if (row.category.fewData) return <FewDataTag />;
  const { medians } = row.category;
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs tabular-nums">
      <span>
        <span className="font-semibold">{formatRate(medians.onlineRate)}</span> <span className="text-muted-foreground">online</span>
      </span>
      <span>
        <span className="font-semibold">{formatRate(medians.noShowRate)}</span> <span className="text-muted-foreground">inasist.</span>
      </span>
      <span>
        <span className="font-semibold">{formatRate(medians.cancelRate)}</span> <span className="text-muted-foreground">cancel.</span>
      </span>
    </span>
  );
}

/** Lo que se ve al abrir un tipo: todos sus valores típicos, su demanda y sus negocios (lo que tenía su tarjeta). */
function TypeDetail({ row }: { row: TypeRow }) {
  const { category, members } = row;
  const currency = members[0]?.currency;
  return (
    <div className="grid grid-cols-1 gap-5 px-4 py-4 md:grid-cols-3">
      <div className="space-y-2">
        <h4 className="text-xs font-medium text-muted-foreground">Valor típico</h4>
        {category.fewData ? (
          <p className="text-sm text-muted-foreground">
            {plural(category.withData, "negocio tiene", "negocios tienen")} 10 citas o más: hacen falta 3 para dar el valor típico.
          </p>
        ) : (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
            {RATE_KEYS.map((key) => (
              <Fragment key={key}>
                <dt className="text-muted-foreground">{RATE_LABELS[key]}</dt>
                <dd className="text-right font-semibold tabular-nums">{formatRate(category.medians[key])}</dd>
              </Fragment>
            ))}
            <dt className="text-muted-foreground">Ticket promedio</dt>
            <dd className="text-right font-semibold tabular-nums">{category.averageTicket === null ? "—" : formatCurrency(category.averageTicket, currency)}</dd>
            <dt className="text-muted-foreground">Citas por agenda</dt>
            <dd className="text-right font-semibold tabular-nums">{category.appointmentsPerAgenda === null ? "—" : String(Math.round(category.appointmentsPerAgenda))}</dd>
          </dl>
        )}
      </div>
      <div className="space-y-2">
        <h4 className="text-xs font-medium text-muted-foreground">Más demanda</h4>
        {category.topDays.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin citas en el periodo.</p>
        ) : (
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
            {category.topDays.map((item) => (
              <Fragment key={`d${item.day}`}>
                <dt>{dayName(item.day)}</dt>
                <dd className="text-right text-muted-foreground tabular-nums">{plural(item.appointments, "cita", "citas")}</dd>
              </Fragment>
            ))}
            {category.topHours.map((item) => (
              <Fragment key={`h${item.hour}`}>
                <dt>Desde las {hourLabel(item.hour)}</dt>
                <dd className="text-right text-muted-foreground tabular-nums">{plural(item.appointments, "cita", "citas")}</dd>
              </Fragment>
            ))}
          </dl>
        )}
      </div>
      <div className="space-y-2">
        <h4 className="text-xs font-medium text-muted-foreground">Sus negocios</h4>
        <ul className="-mx-2 divide-y">
          {members.map((business) => (
            <li key={business.id}>
              <Link to={`/admin/businesses/${business.id}`} className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-muted">
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{business.name}</span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{plural(business.appointments, "cita", "citas")}</span>
                <HealthBadge score={business.health.score} group={business.health.group} className="shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/**
 * «Cada tipo de negocio» (spec 066, historia 4): una fila por tipo, de más a menos citas, con sus negocios, su valor
 * típico (o «Pocos datos») y sus dos días y dos horas de más demanda. Al abrir una fila se ve lo que antes tenía su
 * tarjeta: todos los valores típicos, los tres días y las tres horas, y sus negocios con su salud y su ficha.
 */
export function TypesTable({ rows }: { rows: TypeRow[] }) {
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const baseId = useId();
  const toggle = (key: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <div className="table-cards relative overflow-x-auto">
      <table className="w-full min-w-[52rem] border-separate border-spacing-0 text-sm">
        <caption className="sr-only">Cada tipo de negocio, de más a menos citas</caption>
        <thead>
          <tr className="bg-muted/60 [&>th]:border-b">
            <th scope="col" className={cn(STICKY, HEAD, "z-20 bg-muted text-left")}>
              Tipo
            </th>
            <th scope="col" className={cn(HEAD, "text-right")}>
              Citas
            </th>
            <th scope="col" className={cn(HEAD, "text-right")}>
              Negocios (con 10 o más)
            </th>
            <th scope="col" className={cn(HEAD, "text-left")}>
              Valor típico
            </th>
            <th scope="col" className={cn(HEAD, "text-left")}>
              Días fuertes
            </th>
            <th scope="col" className={cn(HEAD, "text-left")}>
              Horas fuertes
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const expanded = open.has(row.key);
            const detailId = `${baseId}-${row.key}`;
            return (
              <Fragment key={row.key}>
                <tr className="[&>*]:border-b [&>*]:border-border/60 hover:[&>*]:bg-muted/40">
                  <th scope="row" className={cn(STICKY, "px-2 py-1.5 text-left font-normal")}>
                    <button
                      type="button"
                      aria-expanded={expanded}
                      aria-controls={detailId}
                      onClick={() => toggle(row.key)}
                      className="flex w-full items-center gap-1.5 rounded-md px-1 py-1 text-left font-semibold outline-none hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <ChevronRight className={cn("size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none", expanded && "rotate-90")} aria-hidden />
                      <span className="min-w-0 truncate">{row.category.name}</span>
                      <span className="sr-only">{expanded ? ". Cerrar el detalle" : ". Ver el detalle"}</span>
                    </button>
                  </th>
                  <td data-label="Citas" className="px-3 py-2 text-right font-semibold tabular-nums">{formatCount(row.appointments)}</td>
                  <td data-label="Negocios (con 10 o más)" className="px-3 py-2 text-right tabular-nums">
                    <span>
                      {row.category.businesses} <span className="text-muted-foreground">({row.category.withData})</span>
                    </span>
                  </td>
                  <td data-label="Valor típico" className="px-3 py-2">
                    <TypicalRates row={row} />
                  </td>
                  <td data-label="Días fuertes" className="px-3 py-2 text-xs tabular-nums">
                    {row.topDays.length ? row.topDays.map((item) => `${shortDay(item.day)} ${item.appointments}`).join(", ") : "—"}
                  </td>
                  <td data-label="Horas fuertes" className="px-3 py-2 text-xs tabular-nums">
                    {row.topHours.length ? row.topHours.map((item) => `${hourLabel(item.hour)} ${item.appointments}`).join(", ") : "—"}
                  </td>
                </tr>
                {expanded && (
                  <tr id={detailId} data-card="full" className="bg-muted/20 [&>td]:border-b [&>td]:border-border/60">
                    <td colSpan={6} className="p-0">
                      <div className="sticky left-0">
                        <TypeDetail row={row} />
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
