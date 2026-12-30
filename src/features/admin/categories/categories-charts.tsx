import { plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AdminBusinessCategory, AdminBusinessSummary } from "@/types";
import { useAnalyticsChartColors } from "../analytics/charts/analytics-chart-colors";
import { HERO_CARD } from "../overview/hero";
import { Panel } from "../overview/panel";
import { SplitBar } from "../split-bar";
import { CATEGORIES_SHOWN, categoryUse } from "./categories";

/** Arriba de «Categorías» (spec 081): cuáles se usan, cuánto, y las que llevan historia clínica. */
export function CategoriesCharts({ categories, businesses }: { categories: AdminBusinessCategory[]; businesses: AdminBusinessSummary[] }) {
  const { colors } = useAnalyticsChartColors();
  const use = categoryUse(categories, businesses);
  const shown = use.slice(0, CATEGORIES_SHOWN);
  const withAppointments = use.some(({ appointments }) => appointments !== null);
  const weight = (category: (typeof use)[number]) => category.appointments ?? category.businesses;
  const max = Math.max(...shown.map(weight), 1);
  const active = categories.filter(({ isActive }) => isActive).length;
  const health = categories.filter(({ isHealth }) => isHealth).length;
  const unused = categories.length - use.length;
  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4 @[46rem]:grid-cols-[1.25fr_1fr]">
      <Panel
        id="uso"
        title={withAppointments ? "Negocios y citas por tipo" : "Negocios por tipo"}
        aside={withAppointments && <span className="text-xs whitespace-nowrap text-muted-foreground">en 30 días</span>}
      >
        {shown.length === 0 ? (
          <p className="my-auto py-10 text-center text-muted-foreground">Cuando un negocio elija su tipo, aparece aquí.</p>
        ) : (
          <ul className="mt-4 space-y-3.5">
            {shown.map((category) => (
              <li key={category.id}>
                <p className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate">{category.name}</span>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {plural(category.businesses, "negocio", "negocios")}
                    {category.appointments !== null && <span className="ml-2 text-sm font-bold text-foreground">{plural(category.appointments, "cita", "citas")}</span>}
                  </span>
                </p>
                <span aria-hidden className="mt-1.5 block h-2 overflow-hidden rounded-full bg-muted">
                  <span className="panel-grow-x block h-full rounded-full" style={{ width: `${(weight(category) / max) * 100}%`, backgroundColor: colors.series }} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <div className="grid grid-cols-1 gap-3 sm:gap-4 @[34rem]:@max-[46rem]:grid-cols-2">
        <section aria-labelledby="in-use-title" className={cn(HERO_CARD, "justify-center")}>
          <h2 id="in-use-title" className="text-sm font-medium">
            En uso
          </h2>
          <p className="mt-1 flex items-baseline gap-2.5">
            <span className="text-5xl leading-none font-extrabold tracking-[-0.06em] tabular-nums">{use.length}</span>
            <span className="text-hero-foreground/85">de {plural(categories.length, "categoría", "categorías")}</span>
          </p>
          <p className="mt-2.5 text-xs text-hero-foreground/85">
            {unused > 0 ? `${unused === 1 ? "La otra todavía no tiene" : `Las otras ${unused} todavía no tienen`} negocios. ` : ""}
            {active === categories.length ? "Todas se pueden elegir." : `Se pueden elegir ${active}.`}
          </p>
        </section>
        <Panel id="historia" title="Con historia clínica">
          <SplitBar
            className="mt-4"
            parts={[
              { key: "si", label: "Sí", value: health, text: String(health), color: colors.series },
              { key: "no", label: "No", value: categories.length - health, text: String(categories.length - health), color: colors.soft },
            ]}
          />
        </Panel>
      </div>
    </div>
  );
}
