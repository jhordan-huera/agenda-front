import { Ban, ChevronDown, FileText, HandCoins } from "@/components/icons";
import { useId, type ReactNode } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { formatUsdAmount } from "@/lib/constants/business";
import { formatDate, plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AdminBillingCharge, AdminBillingList, AnalyticsMonth, ISODate } from "@/types";
import { dueText, FIGURES, filterOf, groupsOf, hiddenCount, monthName, statusLine, type FigureKey, type StatusLine } from "./billing-board";

/** Lo que se puede hacer con un cobro desde su fila: abrir el panel (revisar o ver), marcarlo pagado o anularlo. */
export type ChargeAction = "open" | "paid" | "void";

const DOTS: Record<StatusLine["tone"], string> = {
  review: "bg-primary",
  late: "bg-destructive",
  plain: "bg-muted-foreground",
  paid: "bg-emerald-600 dark:bg-emerald-400",
};

interface ChargeListProps {
  list: AdminBillingList;
  figure: FigureKey | null;
  showVoid: boolean;
  month: AnalyticsMonth;
  /** Con un mes pasado, lo pendiente es sólo de ese mes. */
  isCurrentMonth: boolean;
  today: ISODate;
  /** Los filtros, dentro de la misma tarjeta. */
  filters?: ReactNode;
  /** Al día (spec 069): la tarjeta del mes ya lo dice, así que la lista no repite «Nada por revisar…». */
  settled?: boolean;
  onToggleVoid: () => void;
  onAction: (action: ChargeAction, charge: AdminBillingCharge) => void;
}

/**
 * Los cobros de la vista (spec 068, historia 2): una fila por cobro, en grupos y con lo que hay que resolver primero.
 * Los anulados del mes, en una línea al pie que se abre.
 */
export function ChargeList({ list, figure, showVoid, month, isCurrentMonth, today, filters, settled, onToggleVoid, onAction }: ChargeListProps) {
  const groups = groupsOf(list, figure, month, today);
  const nothingPending = !settled && figure === null && !groups.some((group) => group.key !== "paid");
  const voided = figure === null ? list.charges.filter((charge) => filterOf(charge) === "void") : [];
  const hidden = hiddenCount(list);
  const voidId = useId();
  const row = (charge: AdminBillingCharge) => <ChargeRow key={charge.id} charge={charge} today={today} onAction={onAction} />;

  return (
    <div className="panel-rise @container overflow-hidden rounded-xl bg-card text-card-foreground ring-1 ring-foreground/10">
      {filters && <div className="border-b px-4 py-3.5">{filters}</div>}
      {nothingPending && (
        <p className="border-b px-4 py-4 text-sm text-muted-foreground last:border-b-0">
          {isCurrentMonth ? "Nada por revisar ni por cobrar." : `No queda nada por cobrar de ${monthName(month, today)}.`}
        </p>
      )}
      {figure !== null && groups.length === 0 && (
        <p className="px-4 py-4 text-sm text-muted-foreground">{FIGURES.find((option) => option.key === figure)!.empty}</p>
      )}
      {groups.map((group) => (
        <section key={group.key} aria-label={group.title} className="border-b last:border-b-0">
          <h2 className="flex items-center justify-between gap-3 border-b bg-muted/60 px-4 py-2 text-xs font-semibold text-muted-foreground">
            {group.title}
            <span className="tabular-nums">
              {group.count}
              <span className="sr-only"> {group.count === 1 ? "cobro" : "cobros"}</span>
            </span>
          </h2>
          <ul className="divide-y">{group.charges.map(row)}</ul>
        </section>
      ))}
      {list.counts.void > 0 && figure === null && (
        <section aria-label="Cobros anulados">
          <button
            type="button"
            aria-expanded={showVoid}
            aria-controls={showVoid ? voidId : undefined}
            onClick={onToggleVoid}
            className="flex min-h-10 w-full cursor-pointer items-center gap-1.5 px-4 py-2 text-left text-xs text-muted-foreground transition-colors outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
          >
            {plural(list.counts.void, "anulado", "anulados")} en {monthName(month, today)}
            <ChevronDown aria-hidden className={cn("size-3.5", showVoid && "rotate-180")} />
          </button>
          {showVoid && (
            <ul id={voidId} className="divide-y border-t">
              {voided.map(row)}
            </ul>
          )}
        </section>
      )}
      {hidden > 0 && (
        <p className="border-t px-4 py-3 text-xs text-muted-foreground">
          {hidden === 1 ? "Falta 1 cobro por mostrar" : `Faltan ${hidden} cobros por mostrar`}: las cifras de arriba sí los cuentan.
        </p>
      )}
    </div>
  );
}

/** Una fila: a lo ancho desde `md`; en el celular, el negocio y el monto arriba, y el estado y su acción abajo. */
function ChargeRow({ charge, today, onAction }: { charge: AdminBillingCharge; today: ISODate; onAction: ChargeListProps["onAction"] }) {
  const status = statusLine(charge, today);
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 @2xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1.5fr)_5.5rem_6.5rem] @2xl:py-2.5">
      <div className="min-w-0">
        <Link to={`/admin/businesses/${charge.business.id}`} className="text-sm font-semibold [overflow-wrap:anywhere] hover:underline">
          {charge.business.name}
        </Link>
        <p className="text-xs text-muted-foreground">{dueText(charge, today)}</p>
      </div>
      <div className="min-w-0 @max-2xl:col-start-1 @max-2xl:row-start-2">
        <p className={cn("flex items-start gap-2 text-sm", status.tone === "late" && "font-medium text-destructive")}>
          <span aria-hidden className={cn("mt-[0.4375rem] size-1.5 shrink-0 rounded-full", DOTS[status.tone])} />
          <span className="min-w-0">{status.text}</span>
        </p>
        {status.details.map((line) => (
          <p key={line} className="pl-3.5 text-xs [overflow-wrap:anywhere] text-muted-foreground">
            {line}
          </p>
        ))}
      </div>
      <p className="text-right text-sm font-bold tabular-nums @max-2xl:col-start-2 @max-2xl:row-start-1 @max-2xl:text-base">{formatUsdAmount(charge.amount)}</p>
      <div className="flex justify-end @max-2xl:col-start-2 @max-2xl:row-start-2 @max-2xl:self-end">
        <RowAction charge={charge} onAction={onAction} />
      </div>
    </li>
  );
}

/** La única acción a la vista de cada fila. `data-charge`: para devolverle el foco al cerrar el panel o un diálogo. */
function RowAction({ charge, onAction }: { charge: AdminBillingCharge; onAction: ChargeListProps["onAction"] }) {
  const of = `el cobro de ${formatDate(charge.dueDate, "MMMM")} de ${charge.business.name}`;
  const size = { size: "sm" as const, className: "max-md:h-10 max-md:px-3.5" };
  if (charge.status === "in_review") {
    return (
      <Button {...size} data-charge={charge.id} aria-label={`Revisar ${of}`} onClick={() => onAction("open", charge)}>
        Revisar
      </Button>
    );
  }
  if (charge.status === "paid" || charge.status === "void") {
    return (
      <Button {...size} variant="ghost" data-charge={charge.id} aria-label={`Ver ${of}`} onClick={() => onAction("open", charge)}>
        Ver
      </Button>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button {...size} variant="outline" data-charge={charge.id} aria-label={`Opciones para ${of}`}>
          Opciones
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        {charge.receipt && (
          <DropdownMenuItem onSelect={() => onAction("open", charge)}>
            <FileText /> Ver el comprobante rechazado
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={() => onAction("paid", charge)}>
          <HandCoins /> Pagado sin comprobante
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={() => onAction("void", charge)}>
          <Ban /> Anular
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
