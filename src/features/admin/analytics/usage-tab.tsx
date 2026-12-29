import { Check, Copy, Minus } from "@/components/icons";
import { useState, type CSSProperties } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AnalyticsSnapshot, BusinessAnalytics } from "@/types";
import { FEATURE_HINTS, FEATURE_KEYS, FEATURE_LABELS, formatCount, formatRate } from "./analytics-format";
import { growDelay } from "./analytics-motion";
import { salesLines } from "./analytics-view";
import { useAnalyticsChartColors } from "./charts/analytics-chart-colors";
import { PeriodAppointmentsCard } from "./charts/outcome-charts";

/** La columna del negocio, fija al desplazarse de lado (en el celular). */
const STICKY_HEAD = "sticky left-0 z-20 bg-muted px-3 shadow-[inset_-1px_0_0_var(--border)]";
const STICKY_CELL = "sticky left-0 z-10 bg-card px-3 shadow-[inset_-1px_0_0_var(--border)]";
const HEAD = "px-3 py-2.5 align-bottom text-xs leading-tight font-medium text-muted-foreground";
const ROW = "[&>*]:border-b [&>*]:border-border/60 last:[&>*]:border-b-0";

const VALUE_HEADS = ["Citas gestionadas", "Reservas online", "Recordatorios", "Confirmaciones", "Cancelaciones con tiempo", "Inasistencias antes → después"];

function CopyLine({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("Copiado");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("No se pudo copiar");
    }
  };
  return (
    <li className="flex items-center gap-3 rounded-lg bg-muted/50 px-3 py-2.5">
      <p className="min-w-0 flex-1 text-sm">{text}</p>
      <Button variant="outline" size="sm" className="shrink-0" onClick={copy}>
        {copied ? <Check /> : <Copy />} {copied ? "Copiado" : "Copiar"}
      </Button>
    </li>
  );
}

function NameCell({ business }: { business: BusinessAnalytics }) {
  return (
    <th scope="row" className={cn(STICKY_CELL, "py-2.5 text-left font-normal")}>
      <Link to={`/admin/businesses/${business.id}`} className="block max-w-40 truncate font-medium hover:underline sm:max-w-56">
        {business.name}
      </Link>
    </th>
  );
}

/** «25 % → 12 %» (sólo con datos suficientes a cada lado). */
function beforeAfter(business: BusinessAnalytics): string {
  const { noShowBefore, noShowAfter, since } = business.value;
  if (noShowBefore === null || noShowAfter === null || !since) return "—";
  return `${formatRate(noShowBefore)} → ${formatRate(noShowAfter)}`;
}

/**
 * Con un mes de hace tiempo (spec 057, RF-008), lo que se borra con los días puede faltar: las lecturas de la campana
 * se guardan 30 días, y la importación y las cancelaciones con tiempo salen de la actividad, que se guarda 3 meses.
 */
function incompleteNotes(snapshot: AnalyticsSnapshot): { features: string[]; timely: boolean } {
  const incomplete = snapshot.month?.incomplete;
  const features = [
    ...(incomplete?.bell ? [`${FEATURE_LABELS.bell}: incompleta, sus lecturas se guardan 30 días.`] : []),
    ...(incomplete?.activity ? [`${FEATURE_LABELS.clientImport}: incompleta, la actividad se guarda 3 meses.`] : []),
  ];
  return { features, timely: Boolean(incomplete?.activity) };
}

/** El nombre de una función, con «(incompleta)» si en ese mes le faltan datos. */
function featureLabel(key: (typeof FEATURE_KEYS)[number], snapshot: AnalyticsSnapshot): string {
  const incomplete = snapshot.month?.incomplete;
  const partial = (key === "bell" && incomplete?.bell) || (key === "clientImport" && incomplete?.activity);
  return partial ? `${FEATURE_LABELS[key]} (incompleta)` : FEATURE_LABELS[key];
}

function Notes({ lines }: { lines: string[] }) {
  if (lines.length === 0) return null;
  return (
    <ul className="mt-3 space-y-0.5 text-xs text-muted-foreground">
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

/** «Adopción de cada función»: en dos columnas, de la más usada a la menos, con cuántos negocios y su %. */
function AdoptionCard({ snapshot, notes }: { snapshot: AnalyticsSnapshot; notes: string[] }) {
  const { colors } = useAnalyticsChartColors();
  const { adoption, businesses } = snapshot.platform;
  const keys = [...FEATURE_KEYS].sort((a, b) => adoption[b].rate - adoption[a].rate);
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Adopción de cada función</CardTitle>
        <CardDescription>Negocios activos que la usaron en el periodo, de {businesses.active}.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
          {keys.map((key, index) => {
            const { rate, businesses: users } = adoption[key];
            return (
              <li key={key}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className={cn("min-w-0 truncate", users === 0 && "text-muted-foreground")} title={FEATURE_HINTS[key]}>
                    {featureLabel(key, snapshot)}
                  </span>
                  <span className={cn("shrink-0 text-xs tabular-nums", users === 0 ? "text-muted-foreground" : "font-semibold")}>
                    {users === 0 ? "Nadie" : `${users} · ${formatRate(rate)}`}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 rounded-full bg-foreground/[0.07]" aria-hidden>
                  {users > 0 && (
                    <span
                      className="analytics-grow-x block h-full min-w-[3px] rounded-full"
                      style={{ width: `${rate * 100}%`, backgroundColor: colors.series, ["--delay" as string]: growDelay(index) } as CSSProperties}
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        <Notes lines={notes} />
      </CardContent>
    </Card>
  );
}

/**
 * Pestaña «Uso y valor» (spec 016; ordenada en la spec 066): arriba, la adopción de cada función junto a cómo terminaron
 * las citas y quién las agendó, con la misma altura; las frases para ventas (sin las que dan 0); y las tablas de qué
 * funciones usa cada negocio activo y del valor del periodo (las inasistencias antes y después de los recordatorios o
 * «Confirmo que voy», sólo con datos suficientes), con el nombre fijo al desplazarse de lado (en el celular, una tarjeta por negocio).
 */
export function UsageTab({ snapshot }: { snapshot: AnalyticsSnapshot }) {
  const active = snapshot.businesses
    .filter((business) => business.status === "active")
    .sort((a, b) => b.value.appointments - a.value.appointments || a.name.localeCompare(b.name, "es"));
  const notes = incompleteNotes(snapshot);
  const lines = salesLines(snapshot);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[3fr_2fr]">
        <AdoptionCard snapshot={snapshot} notes={notes.features} />
        <PeriodAppointmentsCard platform={snapshot.platform} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Para ventas</CardTitle>
          <CardDescription>Los totales de la plataforma en el periodo, listos para copiar.</CardDescription>
        </CardHeader>
        <CardContent>
          {lines.length === 0 ? (
            <p className="text-sm text-muted-foreground">Todavía no hay cifras para ventas en este periodo.</p>
          ) : (
            <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2">
              {lines.map((line) => (
                <CopyLine key={line} text={line} />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card className="gap-0 pb-0">
        <CardHeader className="border-b">
          <CardTitle>Funciones de cada negocio</CardTitle>
          <CardDescription>Qué usó cada negocio activo en el periodo. Pasa el puntero por una función para ver qué cuenta.</CardDescription>
        </CardHeader>
        <div className="table-cards relative overflow-x-auto">
          <table className="w-full min-w-[60rem] border-separate border-spacing-0 text-sm">
            <caption className="sr-only">Funciones que usó cada negocio activo</caption>
            <thead>
              <tr className="bg-muted/60 [&>th]:border-b">
                <th scope="col" className={cn(STICKY_HEAD, HEAD, "w-48 text-left")}>
                  Negocio
                </th>
                {FEATURE_KEYS.map((key) => (
                  <th key={key} scope="col" className={cn(HEAD, "text-center")} title={FEATURE_HINTS[key]}>
                    {featureLabel(key, snapshot)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {active.map((business) => (
                <tr key={business.id} className={ROW}>
                  <NameCell business={business} />
                  {FEATURE_KEYS.map((key) => (
                    <td key={key} data-label={featureLabel(key, snapshot)} className="px-3 py-2.5 text-center">
                      {business.features[key] ? (
                        <Check className="mx-auto size-4 text-ink" aria-label="Sí" />
                      ) : (
                        <Minus className="mx-auto size-4 text-muted-foreground/50" aria-label="No" />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {notes.features.length > 0 && (
          <div className="border-t px-4 pb-3">
            <Notes lines={notes.features} />
          </div>
        )}
      </Card>

      <Card className="gap-0 pb-0">
        <CardHeader className="border-b">
          <CardTitle>Valor del periodo</CardTitle>
          <CardDescription>Lo que Agenda360 le dio a cada negocio activo.</CardDescription>
        </CardHeader>
        <div className="table-cards relative overflow-x-auto">
          <table className="w-full min-w-[48rem] border-separate border-spacing-0 text-sm">
            <caption className="sr-only">Valor del periodo de cada negocio activo</caption>
            <thead>
              <tr className="bg-muted/60 [&>th]:border-b">
                <th scope="col" className={cn(STICKY_HEAD, HEAD, "w-48 text-left")}>
                  Negocio
                </th>
                {VALUE_HEADS.map((label) => (
                  <th key={label} scope="col" className={cn(HEAD, "text-right")}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {active.map((business) => {
                const { value } = business;
                const improved = value.noShowBefore !== null && value.noShowAfter !== null && value.noShowAfter < value.noShowBefore;
                return (
                  <tr key={business.id} className={ROW}>
                    <NameCell business={business} />
                    {[value.appointments, value.online, value.reminders, value.confirmations, value.timelyCancellations].map((amount, index) => (
                      <td key={index} data-label={VALUE_HEADS[index]} className="px-3 py-2.5 text-right tabular-nums">
                        {formatCount(amount)}
                      </td>
                    ))}
                    <td data-label={VALUE_HEADS[5]} className={cn("px-3 py-2.5 text-right tabular-nums", improved && "font-semibold text-emerald-700 dark:text-emerald-300")}>
                      {beforeAfter(business)}
                      {value.since && value.noShowBefore !== null && (
                        <span className="block text-[0.6875rem] font-normal text-muted-foreground">desde el {formatDate(value.since, "d MMM")}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="border-t px-4 py-2.5 text-xs text-muted-foreground">
          Inasistencias antes y después: los 60 días anteriores y posteriores a su primer recordatorio o «Confirmo que voy», con 20 citas cerradas o más a
          cada lado. Cancelaciones con tiempo: 24 horas o más antes de la cita, por el paciente o por el negocio.
          {notes.timely && " En este mes están incompletas: salen de la actividad, que se guarda 3 meses."}
        </p>
      </Card>
    </div>
  );
}
