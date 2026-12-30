import { Plus } from "@/components/icons";
import { useState } from "react";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { PageTitle } from "@/components/shared/page-title";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CreateBusinessDialog } from "@/features/admin/create-business-dialog";
import { GrowthDetailSheet } from "@/features/admin/growth-detail-sheet";
import type { GrowthMetric } from "@/features/admin/growth-labels";
import { BusinessesPanel } from "@/features/admin/overview/businesses-panel";
import { GrowthHero } from "@/features/admin/overview/growth-hero";
import { HealthPanel } from "@/features/admin/overview/health-panel";
import { healthTiles, problemsOf } from "@/features/admin/overview/health-tiles";
import { MetricCards } from "@/features/admin/overview/metric-cards";
import { OpportunitiesPanel } from "@/features/admin/overview/opportunities-panel";
import { longMonth, todoOf } from "@/features/admin/overview/overview";
import { PaidPanel } from "@/features/admin/overview/paid-panel";
import { PlansPanel } from "@/features/admin/overview/plans-panel";
import { TodoStrip } from "@/features/admin/overview/todo-strip";
import { ReferralRewardsSection } from "@/features/admin/referral-rewards-section";
import { idle } from "@/features/admin/sales-lists";
import { useSession } from "@/features/auth/use-session";
import { getGreeting } from "@/features/dashboard/dashboard-metrics";
import { useCurrentUser } from "@/hooks/queries/use-account";
import { useAdminBusinesses, useAdminPlanRequests, useAdminStats, useReferralRewards, useStalledNotice } from "@/hooks/queries/use-admin";
import { DEFAULT_TIMEZONE } from "@/lib/constants/app";
import { capitalize, formatLongDate } from "@/lib/format";
import { getZonedNow } from "@/lib/time";
import { cn } from "@/lib/utils";

/**
 * El Resumen del super admin, como centro de control (spec 080): lo que hay por resolver, las cifras del mes, la tarjeta grande con el
 * día a día, lo cobrado, los negocios, las oportunidades y la salud del sistema. Los descuentos por referidos (spec 023), al final y
 * sólo si hay alguno sin aplicar.
 */
export default function AdminOverviewPage() {
  const stats = useAdminStats();
  const businesses = useAdminBusinesses();
  const requests = useAdminPlanRequests();
  const userQuery = useCurrentUser();
  const user = userQuery.data;
  const { session } = useSession();
  // La página sale toda junta, con sus datos: si cada sección apareciera al llegar lo suyo (la línea de los negocios
  // por plan, los cobros, las solicitudes, el crecimiento), las de abajo saltarían (Speed Insights, 2026-11-15).
  const rewards = useReferralRewards();
  const stalled = useStalledNotice();
  const ready = [stats, businesses, requests, rewards, stalled, userQuery].every(
    (query) => query.data !== undefined || query.isError || query.fetchStatus === "idle",
  );
  const [creating, setCreating] = useState(false);
  const [detail, setDetail] = useState<GrowthMetric | null>(null);
  const data = stats.data;
  const now = getZonedNow(DEFAULT_TIMEZONE);

  if (!ready) {
    return (
      <div className="space-y-3 sm:space-y-4" aria-busy="true">
        <PageTitle title="Plataforma" />
        <OverviewSkeleton />
      </div>
    );
  }

  const list = businesses.data ?? [];
  const tiles = data ? healthTiles(data.health, now.date, session?.platformOwner ? "/admin/database" : undefined) : [];
  const previousMonth = data && longMonth(data.growth.previousFrom.slice(0, 7));

  return (
    // Las columnas dependen del sitio que queda (`@…`), no de la ventana: con el menú oculto o la barra del navegador abierta, cambia.
    <div className="@container space-y-3 sm:space-y-4">
      <PageTitle title="Plataforma" />
      <PageHeader
        title={user ? `${getGreeting(now.minutes)}, ${user.firstName}` : "Resumen de la plataforma"}
        description={
          <>
            {capitalize(formatLongDate(now.date))}
            {data && <span className="@max-[68rem]:hidden"> · {longMonth(data.growth.from.slice(0, 7))} frente a los mismos días de {previousMonth}</span>}
          </>
        }
        actions={
          <Button size="lg" onClick={() => setCreating(true)}>
            <Plus /> Nuevo negocio
          </Button>
        }
      />

      {data && <TodoStrip items={todoOf({ billing: data.billing, requests: requests.data ?? [], rewards: rewards.data ?? [], stalled: stalled.data?.businesses, problems: problemsOf(tiles) })} />}

      {stats.isError && !data ? (
        <ErrorState onRetry={() => stats.refetch()} />
      ) : (
        data && (
          <>
            <MetricCards stats={data} onOpen={setDetail} />
            <div className="grid grid-cols-1 gap-3 sm:gap-4 @[46rem]:grid-cols-3">
              <GrowthHero growth={data.growth} onOpen={setDetail} className={cn(data.billing?.paid ? "@[46rem]:col-span-2" : "@[46rem]:col-span-3")} />
              {data.billing?.paid && <PaidPanel paid={data.billing.paid} next={data.billing.next} />}
            </div>
            <GrowthDetailSheet metric={detail} growth={data.growth} onClose={() => setDetail(null)} />
          </>
        )
      )}

      {businesses.isError && !businesses.data ? (
        <ErrorState onRetry={() => businesses.refetch()} />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:gap-4 @[42rem]:grid-cols-2 @[52rem]:grid-cols-[1.28fr_0.8fr_1.2fr]">
          <BusinessesPanel businesses={list} previousMonth={previousMonth ?? "mes pasado"} className="@[42rem]:@max-[52rem]:col-span-2" />
          {data && <PlansPanel stats={data} idle={idle(list, now.date).length} />}
          <OpportunitiesPanel businesses={list} today={now.date} />
        </div>
      )}

      {data && <HealthPanel tiles={tiles} emailsByDay={data.health.emailsByDay} />}

      <ReferralRewardsSection />

      <CreateBusinessDialog open={creating} onOpenChange={setCreating} />
    </div>
  );
}

/** El Resumen mientras llegan sus datos: la forma de la página, para que nada salte cuando aparece. */
function OverviewSkeleton() {
  return (
    <div className="@container space-y-3 sm:space-y-4" aria-hidden>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-9 w-72 max-w-full" />
          <Skeleton className="h-5 w-96 max-w-full" />
        </div>
        <Skeleton className="h-10 w-40" />
      </div>
      <Skeleton className="h-14 rounded-xl" />
      <div className="grid grid-cols-2 gap-3 @[46rem]:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-32 rounded-xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:gap-4 @[46rem]:grid-cols-3">
        <Skeleton className="h-96 rounded-2xl @[46rem]:col-span-2" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
      <Skeleton className="h-80 rounded-xl" />
    </div>
  );
}
