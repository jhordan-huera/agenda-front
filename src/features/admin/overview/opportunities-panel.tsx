import { ArrowRight } from "@/components/icons";
import { lazy, Suspense } from "react";
import { Link } from "react-router";
import type { AdminBusinessSummary, ISODate } from "@/types";
import { OPPORTUNITIES_SHOWN, opportunitiesOf } from "./overview";
import { Panel } from "./panel";
import { ProspectsLink } from "./prospects-link";

// Aparte: lee la hoja de los prospectos, y el Resumen no espera por ella.
const ProspectsToday = lazy(() => import("./prospects-today"));

/** «Oportunidades» (spec 080): a qué negocio ofrecerle un plan mejor o escribirle, y los prospectos de hoy. */
export function OpportunitiesPanel({ businesses, today, className }: { businesses: AdminBusinessSummary[]; today: ISODate; className?: string }) {
  const all = opportunitiesOf(businesses, today);
  return (
    <Panel id="oportunidades" title="Oportunidades" className={className}>
      {all.length === 0 ? (
        <p className="my-auto py-8 text-center text-muted-foreground">Por ahora, nadie a quien ofrecerle un plan mejor.</p>
      ) : (
        <ul className="mt-1 divide-y">
          {all.slice(0, OPPORTUNITIES_SHOWN).map(({ id, name, text, action }) => (
            <li key={id}>
              <Link to={`/admin/businesses/${id}`} className="group -mx-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg px-2 py-2.5 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50">
                <span className="min-w-0 flex-1 basis-28">
                  <span className="line-clamp-2 font-medium">{name}</span>
                  <span className="block text-xs text-muted-foreground">{text}</span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-ink">
                  {action} <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-auto pt-3">
        <Suspense fallback={<ProspectsLink />}>
          <ProspectsToday today={today} />
        </Suspense>
      </div>
    </Panel>
  );
}
