import { Link } from "react-router";
import { CalendarClock, ChevronRight, CircleCheck, Hourglass, Receipt, ReceiptText, Wallet, type AppIcon } from "@/components/icons";
import type { Appointment } from "@/types";
import { DashCard, DashCardHeader } from "./dash-card";
import type { TodayTodo } from "./today-todo";

const ICONS: Record<TodayTodo["key"], AppIcon> = { close: CalendarClock, receipts: Receipt, pending: Hourglass, missing: ReceiptText, payments: Wallet };

const ROW =
  "group -mx-2 flex w-[calc(100%+1rem)] min-w-0 items-center gap-3 rounded-xl px-2 py-2.5 text-left outline-none hover:bg-accent/60 focus-visible:ring-3 focus-visible:ring-ring/50";

/**
 * «Qué atender primero» en Inicio (specs 082 y 083): lo que pide atención, lo más urgente primero. Cada fila abre la cita que toca, lleva a donde
 * se resuelve o, con varias citas por confirmar, abre su lista.
 */
export function TodoCard({ items, onOpen, onPending, className }: { items: TodayTodo[]; onOpen: (appointment: Appointment) => void; onPending: (() => void) | null; className?: string }) {
  return (
    <DashCard aria-labelledby="todo-heading" className={className}>
      <DashCardHeader id="todo-heading" title="Qué atender primero" />
      {items.length === 0 ? (
        <p className="flex items-center gap-2.5 text-sm">
          <CircleCheck className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
          <span>
            <span className="font-semibold">Todo al día.</span> <span className="text-muted-foreground">No tienes nada pendiente.</span>
          </span>
        </p>
      ) : (
        <ul className="-my-2.5 divide-y">
          {items.map((item) => {
            const open = item.key === "pending" && onPending ? onPending : item.appointment ? () => onOpen(item.appointment!) : null;
            return (
              <li key={item.key} className="min-w-0 py-0.5">
                {open ? (
                  <button type="button" className={ROW} onClick={open}>
                    <TodoContent item={item} />
                  </button>
                ) : (
                  <Link to={item.to ?? "."} state={item.state} className={ROW}>
                    <TodoContent item={item} />
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </DashCard>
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
        <span className="block text-[0.8125rem] leading-snug text-muted-foreground wrap-anywhere">{item.detail}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-ink motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" aria-hidden />
    </>
  );
}
