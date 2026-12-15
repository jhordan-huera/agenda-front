import { Check, Copy, Minus } from "@/components/icons";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RankedBars } from "@/features/reports/ranked-bars";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AnalyticsSnapshot, BusinessAnalytics } from "@/types";
import { FEATURE_HINTS, FEATURE_KEYS, FEATURE_LABELS, formatCount, formatRate } from "./analytics-format";
import { salesPeriod } from "./analytics-period";
import { ChannelChart, OutcomesChart } from "./charts/outcome-charts";

const STICKY_HEAD = "sticky left-0 z-10 bg-muted pl-4 shadow-[inset_-1px_0_0_var(--border)]";
const STICKY_CELL = "sticky left-0 z-10 bg-background pl-4 shadow-[inset_-1px_0_0_var(--border)]";

/** «1 cita» o «1.240 citas»: con un mes suelto los números pequeños son frecuentes. */
const counted = (count: number, one: string, many: string) => `${formatCount(count)} ${count === 1 ? one : many}`;

/** Las frases para ventas con los totales de la plataforma, cada una con su botón «Copiar». */
function salesLines(snapshot: AnalyticsSnapshot): string[] {
  const { platform } = snapshot;
  const period = salesPeriod(snapshot);
  return [
    `Agenda360 gestionó ${counted(platform.appointments, "cita", "citas")} ${period}.`,
    `Los pacientes reservaron ${counted(platform.online, "cita", "citas")} online, sin llamar ni escribir, ${period}.`,
    `Agenda360 envió ${counted(platform.reminders, "recordatorio", "recordatorios")} de citas ${period}.`,
    platform.confirmations === 1
      ? `1 paciente confirmó su cita con «Confirmo que voy» ${period}.`
      : `${formatCount(platform.confirmations)} pacientes confirmaron su cita con «Confirmo que voy» ${period}.`,
    `Los negocios registraron ${counted(platform.newClients, "paciente nuevo", "pacientes nuevos")} ${period}.`,
  ];
}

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
    <li className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm">{text}</p>
      <Button variant="outline" size="sm" className="shrink-0 self-start sm:self-auto" onClick={copy}>
        {copied ? <Check /> : <Copy />} {copied ? "Copiado" : "Copiar"}
      </Button>
    </li>
  );
}

function NameCell({ business }: { business: BusinessAnalytics }) {
  return (
    <TableCell className={STICKY_CELL}>
      <Link to={`/admin/businesses/${business.id}`} className="block max-w-36 truncate font-medium hover:underline sm:max-w-56">
        {business.name}
      </Link>
    </TableCell>
  );
}

/** «25 % → 12 % desde el 3 sep» (sólo con datos suficientes a cada lado). */
function beforeAfter(business: BusinessAnalytics): string {
  const { noShowBefore, noShowAfter, since } = business.value;
  if (noShowBefore === null || noShowAfter === null || !since) return "—";
  return `${formatRate(noShowBefore)} → ${formatRate(noShowAfter)}`;
}

/**
 * Con un mes de hace tiempo (spec 057, RF-008), lo que se borra con los días puede faltar: las lecturas de la campana
 * se guardan 30 días, y la importación y las cancelaciones con tiempo salen de la actividad, que se guarda 5 meses.
 */
function incompleteNotes(snapshot: AnalyticsSnapshot): { features: string[]; timely: boolean } {
  const incomplete = snapshot.month?.incomplete;
  const features = [
    ...(incomplete?.bell ? [`${FEATURE_LABELS.bell}: incompleta, sus lecturas se guardan 30 días.`] : []),
    ...(incomplete?.activity ? [`${FEATURE_LABELS.clientImport}: incompleta, la actividad se guarda 5 meses.`] : []),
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

/**
 * Pestaña «Uso y valor» (Historia 4): los totales de la plataforma listos para ventas, la adopción de cada
 * función, qué funciones usa cada negocio activo y el valor del periodo (con las inasistencias antes y
 * después de los recordatorios o «Confirmo que voy», sólo si hay datos suficientes).
 */
export function UsageTab({ snapshot }: { snapshot: AnalyticsSnapshot }) {
  const active = snapshot.businesses
    .filter((business) => business.status === "active")
    .sort((a, b) => b.value.appointments - a.value.appointments || a.name.localeCompare(b.name, "es"));
  const { adoption, businesses } = snapshot.platform;
  const notes = incompleteNotes(snapshot);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2 xl:items-start">
        <Card>
          <CardHeader>
            <CardTitle>Para ventas</CardTitle>
            <CardDescription>Los totales de la plataforma en el periodo, de todos los negocios, listos para copiar.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="-mx-4 divide-y">
              {salesLines(snapshot).map((line) => (
                <CopyLine key={line} text={line} />
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Adopción de cada función</CardTitle>
            <CardDescription>
              Negocios activos que la usaron en el periodo, de {businesses.active}. A quién enseñarle lo que no usa: en la tabla de abajo.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <RankedBars
              max={1}
              items={[...FEATURE_KEYS]
                .sort((a, b) => adoption[b].rate - adoption[a].rate)
                .map((key) => ({
                  key,
                  label: featureLabel(key, snapshot),
                  value: adoption[key].rate,
                  detail: `${adoption[key].businesses} · ${formatRate(adoption[key].rate)}`,
                }))}
            />
            <Notes lines={notes.features} />
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2 xl:items-start">
        <OutcomesChart platform={snapshot.platform} />
        <ChannelChart platform={snapshot.platform} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Funciones de cada negocio</CardTitle>
          <CardDescription>Qué usó cada negocio activo en el periodo (pasa el ratón por una función para ver qué cuenta).</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-hidden rounded-xl border bg-background">
            <Table className="min-w-max">
              <caption className="sr-only">Funciones que usó cada negocio activo</caption>
              <TableHeader>
                <TableRow className="bg-muted hover:bg-muted">
                  <TableHead className={STICKY_HEAD}>Negocio</TableHead>
                  {FEATURE_KEYS.map((key) => (
                    <TableHead key={key} className="px-3 text-center" title={FEATURE_HINTS[key]}>
                      {featureLabel(key, snapshot)}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {active.map((business) => (
                  <TableRow key={business.id} className="hover:bg-transparent">
                    <NameCell business={business} />
                    {FEATURE_KEYS.map((key) => (
                      <TableCell key={key} className="px-3 text-center">
                        {business.features[key] ? (
                          <Check className="mx-auto size-4 text-emerald-700 dark:text-emerald-300" aria-label="Sí" />
                        ) : (
                          <Minus className="mx-auto size-4 text-muted-foreground/60" aria-label="No" />
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Notes lines={notes.features} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Valor del periodo</CardTitle>
          <CardDescription>
            Lo que Agenda360 le dio a cada negocio activo. Las inasistencias antes y después comparan los 60 días anteriores y
            posteriores a su primer recordatorio o «Confirmo que voy», sólo con 20 citas cerradas o más a cada lado.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-hidden rounded-xl border bg-background">
            <Table className="min-w-max">
              <caption className="sr-only">Valor del periodo de cada negocio activo</caption>
              <TableHeader>
                <TableRow className="bg-muted hover:bg-muted">
                  <TableHead className={STICKY_HEAD}>Negocio</TableHead>
                  {["Citas gestionadas", "Reservas online", "Recordatorios", "Confirmaciones", "Cancelaciones con tiempo", "Inasistencias antes → después"].map(
                    (label) => (
                      <TableHead key={label} className="px-3 text-right">
                        {label}
                      </TableHead>
                    ),
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {active.map((business) => {
                  const { value } = business;
                  const improved = value.noShowBefore !== null && value.noShowAfter !== null && value.noShowAfter < value.noShowBefore;
                  return (
                    <TableRow key={business.id} className="hover:bg-transparent">
                      <NameCell business={business} />
                      {[value.appointments, value.online, value.reminders, value.confirmations, value.timelyCancellations].map((amount, index) => (
                        <TableCell key={index} className="px-3 text-right tabular-nums">
                          {formatCount(amount)}
                        </TableCell>
                      ))}
                      <TableCell className={cn("px-3 text-right tabular-nums", improved && "font-semibold text-emerald-700 dark:text-emerald-300")}>
                        {beforeAfter(business)}
                        {value.since && value.noShowBefore !== null && (
                          <span className="block text-[0.6875rem] font-normal text-muted-foreground">desde el {formatDate(value.since, "d MMM")}</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Cancelaciones con tiempo: las canceladas 24 horas o más antes de la cita, por el paciente o por el negocio. La hora quedó libre.
            {notes.timely && " En este mes están incompletas: salen de la actividad, que se guarda 5 meses."}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
