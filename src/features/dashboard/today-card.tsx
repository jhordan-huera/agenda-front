import type { ReactNode } from "react";
import { Link } from "react-router";
import { CalendarClock, ChevronRight, CircleCheck, Hourglass, Receipt, ReceiptText, Wallet, type AppIcon } from "@/components/icons";
import type { Appointment } from "@/types";
import type { TodayTodo } from "./today-todo";

const ICONS: Record<TodayTodo["key"], AppIcon> = { close: CalendarClock, receipts: Receipt, pending: Hourglass, missing: ReceiptText, payments: Wallet };

const ROW =
  "group flex w-full min-w-0 items-center gap-3 rounded-xl px-2.5 py-2.5 text-left outline-none hover:bg-accent/60 focus-visible:ring-3 focus-visible:ring-ring/50 sm:px-3";

/**
 * «Hoy» (spec 082): lo primero de Inicio. A un lado, la siguiente cita (`children`); al otro, lo que pide atención, lo más urgente primero.
 * Cada fila abre la cita que toca o lleva a donde se resuelve.
 */
export function TodayCard({ summary, items, onOpen, children }: { summary: string; items: TodayTodo[]; onOpen: (appointment: Appointment) => void; children: ReactNode }) {
  return (
    <section aria-labelledby="today-heading" className="@container rounded-2xl border border-border/60 bg-card p-3 shadow-[0_1px_2px_rgb(16_24_40/0.04)] sm:p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-2 pt-1 pb-3 sm:px-1">
        <h2 id="today-heading" className="text-xl font-bold tracking-[-0.01em]">
          Hoy
        </h2>
        <p className="text-sm text-muted-foreground">{summary}</p>
      </div>
      <div className="grid grid-cols-1 gap-3 @[48rem]:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] @[48rem]:gap-4">
        {children}
        <div className="flex min-w-0 flex-col">
          <h3 className="px-2.5 pb-1 text-sm font-semibold text-muted-foreground sm:px-3">Qué atender primero</h3>
          {items.length === 0 ? (
            <p className="flex items-center gap-2.5 px-2.5 py-3 text-sm sm:px-3">
              <CircleCheck className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
              <span>
                <span className="font-semibold">Todo al día.</span> <span className="text-muted-foreground">No tienes nada pendiente.</span>
              </span>
            </p>
          ) : (
            <ul className="grid gap-0.5">
              {items.map((item) => (
                <li key={item.key} className="min-w-0">
                  {item.appointment ? (
                    <button type="button" className={ROW} onClick={() => onOpen(item.appointment!)}>
                      <TodoContent item={item} />
                    </button>
                  ) : (
                    <Link to={item.to ?? "."} state={item.state} className={ROW}>
                      <TodoContent item={item} />
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

function TodoContent({ item }: { item: TodayTodo }) {
  const Icon = ICONS[item.key];
  return (
    <>
      <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-ink">
        <Icon className="size-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm leading-snug font-semibold">{item.title}</span>
        <span className="block text-sm leading-snug text-muted-foreground [overflow-wrap:anywhere]">{item.detail}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-ink motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" aria-hidden />
    </>
  );
}
