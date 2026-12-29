import { WalletCards } from "@/components/icons";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageTitle } from "@/components/shared/page-title";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { monthLabel } from "@/features/admin/analytics/analytics-period";
import { figuresOf, isSettled, viewFromParams, viewParams, type BoardView } from "@/features/admin/billing/billing-board";
import { ChargeDialog, type ChargeDialogKind } from "@/features/admin/billing/charge-dialogs";
import { ChargeList, type ChargeAction } from "@/features/admin/billing/charge-list";
import { ChargeSheet } from "@/features/admin/billing/charge-sheet";
import { MonthPanel } from "@/features/admin/billing/month-panel";
import { PaidHero } from "@/features/admin/billing/paid-hero";
import { UpcomingList } from "@/features/admin/billing/upcoming-list";
import { FilterTabs } from "@/features/admin/filter-select";
import { useAdminBilling } from "@/hooks/queries/use-admin";
import { DEFAULT_TIMEZONE } from "@/lib/constants/app";
import { getZonedNow } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { AdminBillingCharge } from "@/types";

/**
 * «Cobros» de /admin (spec 029; «Tablero compacto», spec 068; con sus gráficas, spec 081): lo cobrado en el mes y en los anteriores, cómo se
 * reparte el dinero del mes o «Todo al día» (spec 069), una fila por cobro y un panel para revisar el comprobante y decidir. Con el mes
 * actual sale todo lo pendiente, también lo de antes, y los próximos cobros; con uno pasado, sólo lo suyo. El estado y el mes van en la
 * dirección.
 */
export default function AdminBillingPage() {
  const [params, setParams] = useSearchParams();
  const today = getZonedNow(DEFAULT_TIMEZONE).date;
  const currentMonth = today.slice(0, 7);
  const view = viewFromParams(params, currentMonth);
  const list = useAdminBilling(view.month);
  const { showVoid } = view;
  const settled = list.data !== undefined && isSettled(list.data);
  // Al día, una cifra en la dirección (del Resumen, o de un enlace viejo) no tiene nada que mostrar: se ignora.
  const figure = settled ? null : view.figure;
  const isCurrentMonth = list.data?.month === currentMonth;
  const upcoming = isCurrentMonth ? list.data!.upcoming : [];
  const figures = list.data ? figuresOf(list.data) : [];

  // El cobro elegido se conserva al cerrar, para que el texto no cambie durante la animación.
  const [sheet, setSheet] = useState<{ open: boolean; charge: AdminBillingCharge | null }>({ open: false, charge: null });
  const [dialog, setDialog] = useState<{ open: boolean; action: { kind: ChargeDialogKind; charge: AdminBillingCharge } | null }>({ open: false, action: null });

  const changeView = (change: Partial<BoardView>) =>
    setParams((previous) => viewParams(previous, { ...viewFromParams(previous, currentMonth), ...change }, currentMonth), { replace: true });

  // Un mes que no existe o sin cobros (una dirección vieja o mal escrita): el actual.
  const months = list.data?.months;
  const unknownMonth = !list.isPlaceholderData && months !== undefined && !months.includes(view.month);
  useEffect(() => {
    if (unknownMonth) setParams((previous) => viewParams(previous, { ...viewFromParams(previous, currentMonth), month: currentMonth }, currentMonth), { replace: true });
  }, [unknownMonth, currentMonth, setParams]);

  const board = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  // Al abrir el panel o un diálogo se guarda a dónde vuelve el foco: su fila y, si se resuelve y se va, la siguiente.
  const focusOrder = useRef<string[]>([]);
  const resolved = useRef(false);
  // Del panel a «Anular»: el foco lo toma la ventana nueva.
  const switching = useRef(false);
  const remember = (charge: AdminBillingCharge) => {
    const ids = [...(board.current?.querySelectorAll<HTMLElement>("[data-charge]") ?? [])].map((element) => element.dataset.charge!);
    const index = ids.indexOf(charge.id);
    focusOrder.current = [charge.id, ...ids.slice(index + 1), ...ids.slice(0, Math.max(index, 0)).reverse()];
    resolved.current = false;
  };
  const returnFocus = () => {
    if (switching.current) {
      switching.current = false;
      return;
    }
    const order = resolved.current ? focusOrder.current.slice(1) : focusOrder.current;
    const target = order.map((id) => board.current?.querySelector<HTMLElement>(`[data-charge="${id}"]`)).find(Boolean);
    (target ?? heading.current)?.focus();
  };

  const openDialog = (kind: ChargeDialogKind, charge: AdminBillingCharge) => setDialog({ open: true, action: { kind, charge } });
  const handleAction = (action: ChargeAction, charge: AdminBillingCharge) => {
    remember(charge);
    // El aviso del cobro anterior («Pago confirmado») taparía los botones del panel.
    toast.dismiss();
    if (action === "open") setSheet({ open: true, charge });
    else openDialog(action, charge);
  };

  return (
    <div className="@container space-y-3 sm:space-y-4">
      <PageTitle title="Cobros" />
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h1 ref={heading} tabIndex={-1} className="text-3xl font-extrabold tracking-[-0.02em] outline-none">
          Cobros
        </h1>
        <Select value={view.month} onValueChange={(month) => changeView({ month })} disabled={!months}>
          <SelectTrigger aria-label="Mes" className="w-auto min-w-44 bg-background max-md:data-[size=default]:h-10">
            <SelectValue placeholder={monthLabel(view.month)} />
          </SelectTrigger>
          <SelectContent position="popper" align="end">
            {(months ?? [view.month]).map((month) => (
              <SelectItem key={month} value={month}>
                {monthLabel(month)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {list.isError ? (
        <ErrorState onRetry={() => list.refetch()} />
      ) : !list.data ? (
        <BoardSkeleton />
      ) : months!.length === 1 && Object.values(list.data.counts).every((count) => count === 0) ? (
        <div className="space-y-3 sm:space-y-4">
          <EmptyState icon={WalletCards} title="Todavía no hay cobros" description="El primero sale solo el día de pago de un negocio con un plan de pago." />
          {upcoming.length > 0 && <UpcomingList upcoming={upcoming} today={today} />}
        </div>
      ) : (
        <div ref={board} className={cn("space-y-3 sm:space-y-4", list.isPlaceholderData && "opacity-60")} aria-busy={list.isPlaceholderData}>
          <div className="grid grid-cols-1 gap-3 sm:gap-4 @[46rem]:grid-cols-[1.65fr_1fr]">
            <PaidHero month={list.data.month} isCurrentMonth={isCurrentMonth} amount={list.data.amounts.paid} paid={list.data.paid} today={today} />
            <MonthPanel list={list.data} month={list.data.month} isCurrentMonth={isCurrentMonth} today={today} />
          </div>
          {(!settled || list.data.counts.paid + list.data.counts.void > 0) && (
            <ChargeList
              list={list.data}
              figure={figure}
              showVoid={showVoid}
              month={list.data.month}
              isCurrentMonth={isCurrentMonth}
              today={today}
              settled={settled}
              filters={
                !settled && (
                  <FilterTabs
                    none="all"
                    label="Qué cobros ver"
                    value={figure ?? "all"}
                    onChange={(value) => changeView({ figure: value === "all" ? null : value, showVoid: false })}
                    options={[
                      { value: "all", label: "Todos", count: figures.reduce((sum, item) => sum + item.count, 0) },
                      ...figures.map(({ key, label, count }) => ({ value: key, label, count })),
                    ]}
                  />
                )
              }
              onToggleVoid={() => changeView({ figure: null, showVoid: !showVoid })}
              onAction={handleAction}
            />
          )}
          {upcoming.length > 0 && <UpcomingList upcoming={upcoming} today={today} />}
        </div>
      )}

      <ChargeSheet
        charge={sheet.charge}
        open={sheet.open}
        today={today}
        onClose={(done) => {
          resolved.current = done;
          setSheet((previous) => ({ ...previous, open: false }));
        }}
        onVoid={(charge) => {
          switching.current = true;
          setSheet((previous) => ({ ...previous, open: false }));
          openDialog("void", charge);
        }}
        onReturnFocus={returnFocus}
      />
      <ChargeDialog
        action={dialog.action}
        open={dialog.open}
        onClose={(done) => {
          resolved.current = done;
          setDialog((previous) => ({ ...previous, open: false }));
        }}
        onReturnFocus={returnFocus}
      />
    </div>
  );
}

/** Mientras llega: la forma de la página, para que nada salte. */
function BoardSkeleton() {
  return (
    <div className="space-y-3 sm:space-y-4" role="status" aria-label="Cargando los cobros">
      <div className="grid grid-cols-1 gap-3 sm:gap-4 @[46rem]:grid-cols-[1.65fr_1fr]">
        <Skeleton className="h-80 rounded-2xl" />
        <Skeleton className="h-64 rounded-xl @[46rem]:h-80" />
      </div>
      <Skeleton className="h-80 rounded-xl" />
    </div>
  );
}
