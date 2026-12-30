import { Check } from "@/components/icons";
import { formatUsdAmount } from "@/lib/constants/business";
import type { Plan } from "@/lib/constants/plans";
import { plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PlanPrices } from "@/types";
import { HERO_CARD } from "../overview/hero";
import type { PlanFigures } from "./plans";

/** El precio y a qué corresponde; Free no se paga. */
function priceOf(plan: Plan, prices: PlanPrices): { price: string; detail: string } {
  if (plan.id === "free") return { price: "$0", detail: "15 días de prueba" };
  if (plan.id === "pro") return { price: formatUsdAmount(prices.proPrice), detail: "al mes" };
  return { price: formatUsdAmount(prices.businessPrice), detail: `con ${plural(prices.businessIncludedAgendas, "agenda", "agendas")}` };
}

interface PlanCardProps {
  plan: Plan;
  figures: PlanFigures;
  prices: PlanPrices | undefined;
  featured: boolean;
}

/** Un plan (spec 081): cuántos negocios lo tienen, su precio, lo que deja al mes y lo que incluye. */
export function PlanCard({ plan, figures, prices, featured }: PlanCardProps) {
  const price = prices && priceOf(plan, prices);
  const quiet = featured ? "text-hero-foreground/85" : "text-muted-foreground";
  const features = plan.id === "business" && prices ? [...plan.features, `Cada agenda más: ${formatUsdAmount(prices.businessExtraAgendaPrice)}`] : plan.features;
  return (
    <section aria-labelledby={`plan-${plan.id}`} className={cn(featured ? HERO_CARD : "panel-rise flex min-w-0 flex-col rounded-2xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5")}>
      <div className="flex items-center justify-between gap-3">
        <h2 id={`plan-${plan.id}`} className="text-lg font-bold">
          {plan.name}
        </h2>
        <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap tabular-nums", featured ? "bg-hero-foreground/15" : "bg-muted text-muted-foreground")}>
          {plural(figures.businesses, "negocio", "negocios")}
        </span>
      </div>
      {price && (
        <p className="mt-3 flex flex-wrap items-baseline gap-x-2">
          <span className="text-3xl leading-tight font-extrabold tracking-[-0.03em] tabular-nums">{price.price}</span>
          <span className={cn("text-xs", quiet)}>{price.detail}</span>
        </p>
      )}
      {figures.income !== null && (
        <p className={cn("mt-1 text-sm font-semibold tabular-nums", !featured && (figures.income > 0 ? "text-ink" : "text-muted-foreground"))}>
          {figures.income > 0 ? `Deja ${formatUsdAmount(figures.income)} al mes` : "Sin ingresos"}
        </p>
      )}
      <ul className={cn("mt-4 space-y-2 border-t pt-4 text-[0.8125rem]", featured && "border-hero-foreground/25")}>
        {features.map((feature) => (
          <li key={feature} className="flex gap-2">
            <Check className={cn("mt-0.5 size-4 shrink-0", !featured && "text-ink")} aria-hidden />
            <span className="min-w-0">{feature}</span>
          </li>
        ))}
      </ul>
      <p className={cn("mt-auto pt-4 text-xs", quiet)}>
        {figures.agendas === 0 ? "Sin agendas activas" : plural(figures.agendas, "agenda activa", "agendas activas")}
      </p>
    </section>
  );
}
