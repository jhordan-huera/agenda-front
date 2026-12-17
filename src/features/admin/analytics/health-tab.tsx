import { ArrowRight, CircleCheck, Info, Mail, Phone, TrendingUp } from "@/components/icons";
import type { CSSProperties } from "react";
import { Link } from "react-router";
import { WhatsAppIcon } from "@/components/shared/whatsapp-icon";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { plural } from "@/lib/format";
import { getWhatsAppUrl } from "@/lib/whatsapp";
import type { AnalyticsSnapshot, BusinessAnalytics, HealthGroup } from "@/types";
import { PlanBadge } from "../business-badges";
import { nextPlan } from "../sales-lists";
import { formatGrowth } from "./analytics-format";
import { growDelay } from "./analytics-motion";
import { HealthBadge } from "./analytics-parts";
import { reasonTally } from "./analytics-view";
import { useAnalyticsChartColors } from "./charts/analytics-chart-colors";

const GROUP_ORDER: Record<HealthGroup, number> = { critical: 0, risk: 1, healthy: 2 };
const GROUPS: { group: HealthGroup; plural: string; range: string }[] = [
  { group: "healthy", plural: "Sanos", range: "70 a 100" },
  { group: "risk", plural: "En riesgo", range: "40 a 69" },
  { group: "critical", plural: "Críticos", range: "menos de 40" },
];

/** Para llamar al propietario: teléfono, WhatsApp (con el saludo ya escrito) y email. Sólo su contacto. */
function OwnerContact({ business }: { business: BusinessAnalytics }) {
  const { owner } = business;
  if (!owner) return <p className="text-xs text-muted-foreground">Sin propietario: agrégalo desde su ficha.</p>;
  const firstName = owner.name.split(" ")[0];
  const whatsapp = owner.phone
    ? getWhatsAppUrl(owner.phone, business.timezone, `Hola ${firstName}, te escribo de Agenda360 para saber cómo te va con ${business.name}.`)
    : null;
  // Según el ancho de su lugar (una columna de «Listos para subir de plan» o la fila entera): los botones al lado o debajo.
  return (
    <div className="@container">
      <div className="flex flex-col gap-2 @md:flex-row @md:items-center @md:justify-between">
        <p className="min-w-0 text-xs">
          <span className="font-medium">{owner.name}</span>
          <span className="block truncate text-muted-foreground">
            {owner.phone || "Sin teléfono"} · {owner.email}
          </span>
        </p>
        <div className="flex shrink-0 flex-wrap gap-1.5">
          {owner.phone && (
            <Button asChild variant="outline" size="sm">
              <a href={`tel:${owner.phone.replace(/[^\d+]/g, "")}`} aria-label={`Llamar a ${owner.name}`}>
                <Phone /> Llamar
              </a>
            </Button>
          )}
          {whatsapp && (
            <Button asChild variant="outline" size="sm">
              <a href={whatsapp} target="_blank" rel="noreferrer" aria-label={`Escribir por WhatsApp a ${owner.name}`}>
                <WhatsAppIcon className="size-3.5" /> WhatsApp
              </a>
            </Button>
          )}
          <Button asChild variant="outline" size="sm">
            <a href={`mailto:${owner.email}`} aria-label={`Escribir un email a ${owner.name}`}>
              <Mail /> Email
            </a>
          </Button>
        </div>
      </div>
    </div>
  );
}

function BusinessName({ business }: { business: BusinessAnalytics }) {
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-2">
      <Link to={`/admin/businesses/${business.id}`} className="truncate text-sm font-semibold hover:underline">
        {business.name}
      </Link>
      <PlanBadge plan={business.plan} />
      <span className="text-xs text-muted-foreground">{business.category.name}</span>
    </span>
  );
}

/**
 * «Cómo están los negocios» (spec 066, historia 3): una franja a lo ancho con cuántos sanos de cuántos y su barra por
 * grupo, una línea por grupo con sus puntos, y si ninguno está en riesgo, dicho en una línea con lo que más les resta.
 * Junta lo que antes eran tres cifras y una dona. A lo ancho, y no al lado de la lista, para no dejar espacio vacío
 * cuando la lista es larga.
 */
function HealthOverview({ active }: { active: BusinessAnalytics[] }) {
  const { health } = useAnalyticsChartColors();
  const count = (group: HealthGroup) => active.filter((business) => business.health.group === group).length;
  const healthy = count("healthy");
  const atRisk = active.length - healthy;
  const reasons = reasonTally(active);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Cómo están los negocios</CardTitle>
        <CardDescription>Su salud parte de 100 puntos y resta por cada señal de riesgo.</CardDescription>
      </CardHeader>
      <CardContent>
        {active.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aún no hay negocios activos.</p>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 lg:gap-8">
            <div className="space-y-3">
              <p className="flex items-baseline gap-2">
                <span className="text-3xl leading-none font-bold tracking-tight tabular-nums">{healthy}</span>
                <span className="text-sm text-muted-foreground">de {plural(active.length, "negocio activo está sano", "negocios activos están sanos")}</span>
              </p>
              <div
                className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-foreground/[0.07]"
                role="img"
                aria-label={GROUPS.map(({ group, plural: label }) => `${label}: ${count(group)}`).join(", ")}
              >
                {GROUPS.filter(({ group }) => count(group) > 0).map(({ group }, index) => (
                  <span
                    key={group}
                    className="analytics-grow-x h-full"
                    style={{ width: `${(count(group) / active.length) * 100}%`, backgroundColor: health[group], ["--delay" as string]: growDelay(index * 2) } as CSSProperties}
                  />
                ))}
              </div>
            </div>
            <dl className="divide-y text-sm">
              {GROUPS.map(({ group, plural: label, range }) => (
                <div key={group} className="flex items-center justify-between gap-3 py-1.5 first:pt-0 last:pb-0">
                  <dt className="flex min-w-0 items-center gap-2">
                    <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ backgroundColor: health[group] }} />
                    {label} <span className="text-xs text-muted-foreground">{range}</span>
                  </dt>
                  <dd className="font-semibold tabular-nums">{count(group)}</dd>
                </div>
              ))}
            </dl>
            <div className="space-y-2 rounded-lg bg-muted/60 px-3 py-2.5">
              {atRisk === 0 && (
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <CircleCheck className="size-4 text-emerald-700 dark:text-emerald-300" aria-hidden />
                  Ninguno en riesgo
                </p>
              )}
              {reasons.length === 0 ? (
                <p className="text-xs text-muted-foreground">Ninguna señal de riesgo.</p>
              ) : (
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">Lo que más les resta</p>
                  <ul className="space-y-1 text-xs">
                    {reasons.map(({ reason, businesses }) => (
                      <li key={reason} className="flex items-start justify-between gap-3">
                        <span className="min-w-0">{reason}</span>
                        <span className="shrink-0 text-muted-foreground tabular-nums">{plural(businesses, "negocio", "negocios")}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** «Listos para subir de plan»: el plan que conviene ofrecerle, por qué, y cómo hablar con su propietario. */
function UpsellCard({ ready }: { ready: BusinessAnalytics[] }) {
  return (
    <Card className="gap-0">
      <CardHeader className="border-b pb-4">
        <CardTitle>Listos para subir de plan</CardTitle>
        <CardDescription>Cerca del tope, crecen rápido, usan todo su equipo o sus agendas, o tienen mucha demanda.</CardDescription>
        {ready.length > 0 && (
          <CardAction>
            <span className="inline-flex h-6 items-center rounded-full bg-accent px-2.5 text-xs font-semibold text-ink tabular-nums">{plural(ready.length, "negocio", "negocios")}</span>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="px-0">
        {ready.length === 0 ? (
          <p className="px-4 py-4 text-sm text-muted-foreground">Ningún negocio está listo para subir de plan todavía.</p>
        ) : (
          <ul className="grid grid-cols-1 xl:grid-cols-2" aria-label="Listos para subir de plan">
            {ready.map((business) => {
              const offer = nextPlan(business.plan);
              return (
                <li key={business.id} className="space-y-2.5 border-b px-4 py-3.5 last:border-b-0 xl:odd:border-r xl:[&:nth-last-child(2):nth-child(odd)]:border-b-0">
                  <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                    <BusinessName business={business} />
                    <p className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
                      {plural(business.appointments, "cita", "citas")} · {formatGrowth(business.growth)}
                    </p>
                  </div>
                  <ul className="space-y-0.5 text-sm">
                    {business.upsell.map((reason) => (
                      <li key={reason} className="flex items-start gap-1.5">
                        <TrendingUp className="mt-0.5 size-3.5 shrink-0 text-emerald-700 dark:text-emerald-300" aria-hidden />
                        {reason}
                      </li>
                    ))}
                  </ul>
                  <p className="inline-flex items-center gap-1 text-sm font-semibold text-ink">
                    <ArrowRight className="size-3.5" aria-hidden /> {offer ? `Ofrecerle ${offer.name}` : "Ofrecerle más agendas"}
                  </p>
                  <OwnerContact business={business} />
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Pestaña «Salud y ventas» (spec 016; sin huecos, spec 066): «Cómo están los negocios» en una franja, «Listos para subir
 * de plan» en dos columnas y, sólo si hay alguno, «En riesgo» a lo ancho: los críticos primero, con sus motivos y el
 * contacto del propietario. «Negocios para vender» del Inicio sigue igual.
 *
 * Con un mes elegido (spec 057, RF-007) la página le pasa la foto de 30 días y `notice`: la salud es de hoy.
 */
export function HealthTab({ snapshot, notice }: { snapshot: AnalyticsSnapshot; notice?: string }) {
  const active = snapshot.businesses.filter((business) => business.status === "active");
  const atRisk = active
    .filter((business) => business.health.group !== "healthy")
    .sort((a, b) => GROUP_ORDER[a.health.group] - GROUP_ORDER[b.health.group] || a.health.score - b.health.score || a.name.localeCompare(b.name, "es"));
  const ready = active
    .filter((business) => business.upsell.length > 0)
    .sort((a, b) => b.upsell.length - a.upsell.length || b.appointments - a.appointments || a.name.localeCompare(b.name, "es"));

  return (
    <div className="space-y-4">
      {notice && (
        <p className="flex items-start gap-3 rounded-lg border bg-muted/50 p-3 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          {notice}
        </p>
      )}

      <HealthOverview active={active} />
      <UpsellCard ready={ready} />

      {atRisk.length > 0 && (
        <Card className="gap-0">
          <CardHeader className="border-b pb-4">
            <CardTitle>En riesgo</CardTitle>
            <CardDescription>Los que pueden irse, los críticos primero, con sus motivos y a quién llamar.</CardDescription>
          </CardHeader>
          <CardContent className="px-0">
            <ul className="grid grid-cols-1 divide-y xl:grid-cols-2 xl:divide-y-0" aria-label="Negocios en riesgo">
              {atRisk.map((business) => (
                <li key={business.id} className="space-y-2 px-4 py-3.5 xl:border-b xl:odd:border-r">
                  <div className="flex items-start justify-between gap-3">
                    <BusinessName business={business} />
                    <HealthBadge score={business.health.score} group={business.health.group} className="shrink-0" />
                  </div>
                  <ul className="list-disc space-y-0.5 pl-5 text-sm">
                    {business.health.reasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                  <OwnerContact business={business} />
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
