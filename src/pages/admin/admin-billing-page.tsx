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
import { figuresOf, isSettled, monthName, viewFromParams, viewParams, type BoardView, type Figure } from "@/features/admin/billing/billing-board";
import { ChargeDialog, type ChargeDialogKind } from "@/features/admin/billing/charge-dialogs";
import { ChargeList, type ChargeAction } from "@/features/admin/billing/charge-list";
import { ChargeSheet } from "@/features/admin/billing/charge-sheet";
import { SettledCard } from "@/features/admin/billing/settled-card";
import { UpcomingList } from "@/features/admin/billing/upcoming-list";
import { FIGURE_CELL, FIGURE_GRID, FigureCell } from "@/features/admin/figure-strip";
import { useAdminBilling } from "@/hooks/queries/use-admin";
import { DEFAULT_TIMEZONE } from "@/lib/constants/app";
import { formatUsdAmount } from "@/lib/constants/business";
import { getZonedNow } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { AdminBillingCharge } from "@/types";

const STRIP = cn(FIGURE_GRID, "lg:grid-cols-4");
/** En el celular, un poco más juntas: la lista empieza antes y «Cobrado en septiembre» cabe en una línea. */
const COMPACT = "max-md:px-3 max-md:py-2.5";

/**
 * «Cobros» de /admin (spec 029), como «Tablero compacto» (spec 068): cuánto dinero hay por revisar, atrasado, por pagar
 * y cobrado, una fila por cobro y un panel para revisar el comprobante y decidir. Con el mes actual sale todo lo
 * pendiente, también lo de antes; con uno pasado, sólo lo suyo. El estado y el mes van en la dirección. Sin nada
 * pendiente, la franja cede su lugar a «Todo al día» y, en el mes actual, se ven los próximos cobros (spec 069).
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
  const upcoming = list.data?.month === currentMonth ? list.data.upcoming : [];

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
    <div className="space-y-4 md:space-y-6">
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
        <div className="space-y-3 md:space-y-4">
          <EmptyState icon={WalletCards} title="Todavía no hay cobros" description="El primero sale solo el día de pago de un negocio con un plan de pago." />
          {upcoming.length > 0 && <UpcomingList upcoming={upcoming} today={today} />}
        </div>
      ) : settled ? (
        <div ref={board} className={cn("space-y-3 md:space-y-4", list.isPlaceholderData && "opacity-60")} aria-busy={list.isPlaceholderData}>
          <SettledCard
            month={list.data.month}
            isCurrentMonth={list.data.month === currentMonth}
            paidAmount={list.data.amounts.paid}
            paidCount={list.data.counts.paid}
            upcoming={upcoming}
            today={today}
          />
          <div className={cn(upcoming.length > 0 && "grid items-start gap-3 md:gap-4 lg:grid-cols-2")}>
            {upcoming.length > 0 && <UpcomingList upcoming={upcoming} today={today} />}
            {list.data.counts.paid + list.data.counts.void > 0 && (
              <ChargeList
                list={list.data}
                figure={null}
                showVoid={showVoid}
                month={list.data.month}
                isCurrentMonth={list.data.month === currentMonth}
                today={today}
                settled
                onToggleVoid={() => changeView({ figure: null, showVoid: !showVoid })}
                onAction={handleAction}
              />
            )}
          </div>
        </div>
      ) : (
        <div ref={board} className={cn("space-y-3 md:space-y-4", list.isPlaceholderData && "opacity-60")} aria-busy={list.isPlaceholderData}>
          <section aria-label="Cuánto dinero hay en cada estado" className={STRIP}>
            {figuresOf(list.data).map((item) => (
              <BillingFigure
                key={item.key}
                figure={item}
                label={item.key === "paid" ? `Cobrado en ${monthName(list.data.month, today)}` : item.label}
                pressed={figure === item.key}
                onClick={() => changeView({ figure: figure === item.key ? null : item.key, showVoid: false })}
              />
            ))}
          </section>
          <ChargeList
            list={list.data}
            figure={figure}
            showVoid={showVoid}
            month={list.data.month}
            isCurrentMonth={list.data.month === currentMonth}
            today={today}
            onToggleVoid={() => changeView({ figure: null, showVoid: !showVoid })}
            onAction={handleAction}
          />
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

/** Una cifra de la franja: su monto, cuántos son y, al tocarla, sólo esos cobros. */
function BillingFigure({ figure, label, pressed, onClick }: { figure: Figure; label: string; pressed: boolean; onClick: () => void }) {
  const amount = formatUsdAmount(figure.amount);
  return (
    <FigureCell
      label={label}
      value={
        figure.count === 0 ? (
          "Nada"
        ) : (
          <span className={cn(figure.key === "late" && "text-destructive", figure.key === "review" && "text-ink")}>{amount}</span>
        )
      }
      spoken={figure.count === 0 ? "Nada" : amount}
      detail={figure.count === 0 ? null : figure.detail}
      empty={figure.count === 0}
      pressed={pressed}
      onClick={onClick}
      className={COMPACT}
    />
  );
}

/** Mientras llega: la franja y unas filas con el mismo alto, para que nada salte. */
function BoardSkeleton() {
  return (
    <div className="space-y-3 md:space-y-4" role="status" aria-label="Cargando los cobros">
      <div className={STRIP}>
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className={cn(FIGURE_CELL, COMPACT)}>
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-[1.875rem] w-24" />
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </div>
      <Skeleton className="h-80 rounded-xl" />
    </div>
  );
}
