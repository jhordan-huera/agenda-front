import { useState } from "react";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { PageTitle } from "@/components/shared/page-title";
import { Skeleton } from "@/components/ui/skeleton";
import { PlanPricesCard } from "@/features/admin/plan-prices-card";
import { PlanRequestsCard } from "@/features/admin/plan-requests-card";
import { IncomePanel } from "@/features/admin/plans/income-panel";
import { PlanCard } from "@/features/admin/plans/plan-card";
import { featuredPlan, planFigures } from "@/features/admin/plans/plans";
import { PricesPanel } from "@/features/admin/plans/prices-panel";
import { useAdminBusinesses, useAdminPlanRequests, usePlanPrices } from "@/hooks/queries/use-admin";
import { PLANS } from "@/lib/constants/plans";

/**
 * /admin → Planes (spec 081): arriba, las solicitudes sin responder, que cuenta el menú (spec 067); después, cada plan con lo que incluye, lo
 * que cuesta y lo que deja, y los precios, que se cambian aquí (spec 029).
 */
export default function AdminPlansPage() {
  const businesses = useAdminBusinesses();
  const prices = usePlanPrices();
  const requests = useAdminPlanRequests();
  const [editing, setEditing] = useState(false);
  const pendingRequests = (requests.data ?? []).some((request) => request.status === "pending");
  const figures = planFigures(businesses.data ?? []);
  const featured = featuredPlan(figures);
  // Todo junto: si cada parte apareciera al llegar lo suyo, lo de abajo saltaría.
  const loading = [businesses, prices, requests].some((query) => query.isPending);

  return (
    <div className="@container space-y-3 sm:space-y-4">
      <PageTitle title="Planes" />
      <PageHeader title="Planes" description="Precios, límites y cuánto deja cada uno." />

      {loading ? (
        <>
          <div className="grid grid-cols-1 gap-3 sm:gap-4 @[46rem]:grid-cols-3">
            {PLANS.map((plan) => (
              <Skeleton key={plan.id} className="h-72 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-56 rounded-xl" />
        </>
      ) : (
        <>
          {pendingRequests && <PlanRequestsCard />}
          {businesses.isError ? (
            <ErrorState onRetry={() => businesses.refetch()} />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:gap-4 @[46rem]:grid-cols-3">
              {PLANS.map((plan, index) => (
                <PlanCard key={plan.id} plan={plan} figures={figures[index]} prices={prices.data} featured={plan.id === featured} />
              ))}
            </div>
          )}
          {editing || !prices.data ? (
            <PlanPricesCard onClose={() => setEditing(false)} />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:gap-4 @[46rem]:grid-cols-[1fr_1.25fr]">
              {figures.every(({ income }) => income !== null) && <IncomePanel figures={figures} />}
              <PricesPanel prices={prices.data} onEdit={() => setEditing(true)} />
            </div>
          )}
        </>
      )}

      <p className="text-xs text-muted-foreground">
        Los negocios no ven los planes ni los precios: el propietario sólo ve su total. El plan, las agendas contratadas (Business) y un precio
        especial se cambian desde la ficha de cada negocio.
      </p>
    </div>
  );
}
