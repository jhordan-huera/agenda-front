import { ArrowRight, CircleCheck, CreditCard, Gift, Hourglass, Receipt, TriangleAlert, WalletCards, type AppIcon } from "@/components/icons";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { cn } from "@/lib/utils";
import type { TodoItem } from "./overview";

const ICONS: Record<TodoItem["key"], AppIcon> = { health: TriangleAlert, review: Receipt, overdue: WalletCards, plans: CreditCard, stalled: Hourglass, rewards: Gift };

const LINK = "group flex min-w-0 items-center gap-3 bg-card px-4 py-3.5 outline-none hover:bg-accent/40 focus-visible:z-10 focus-visible:ring-3 focus-visible:ring-ring/50";

/** Lo de otra página va con el enrutador; lo de ésta, a su sección. */
function ItemLink({ to, children }: { to: string; children: ReactNode }) {
  return to.startsWith("#") ? (
    <a href={to} className={LINK}>
      {children}
    </a>
  ) : (
    <Link to={to} className={LINK}>
      {children}
    </Link>
  );
}

/** «Por resolver» (spec 080): lo primero del Resumen. Sin nada pendiente, una línea que lo dice. */
export function TodoStrip({ items }: { items: TodoItem[] }) {
  if (items.length === 0) {
    return (
      <p className="panel-rise flex items-center gap-2.5 rounded-xl bg-card px-4 py-3 text-sm ring-1 ring-foreground/10">
        <CircleCheck className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
        <span>
          <span className="font-semibold">Todo al día.</span> <span className="text-muted-foreground">No tienes nada por resolver.</span>
        </span>
      </p>
    );
  }
  const total = items.reduce((sum, item) => sum + item.count, 0);
  return (
    <section aria-labelledby="todo-title" className="panel-rise flex flex-col overflow-hidden rounded-xl bg-foreground/10 ring-1 ring-ink/35 @[68rem]:flex-row">
      <h2
        id="todo-title"
        className="flex shrink-0 items-center justify-between gap-3 bg-accent px-4 py-2.5 text-sm font-bold text-ink @[68rem]:flex-col @[68rem]:items-start @[68rem]:justify-center @[68rem]:gap-0.5 @[68rem]:px-5"
      >
        Por resolver <span className="text-xl leading-tight tabular-nums @[68rem]:text-2xl">{total}</span>
      </h2>
      <ul className={cn("grid min-w-0 flex-1 gap-px pt-px @xl:grid-cols-2 @[68rem]:pt-0 @[68rem]:pl-px", items.length < 4 ? "@[54rem]:auto-cols-fr @[54rem]:grid-flow-col @[54rem]:grid-cols-none" : items.length > 4 && "@[54rem]:grid-cols-3")}>
        {items.map(({ key, title, detail, action, to }, index) => {
          const Icon = ICONS[key];
          return (
            <li key={key} className={cn("grid min-w-0", items.length % 2 === 1 && index === items.length - 1 && "@xl:@max-[54rem]:col-span-2", items.length === 5 && index === 4 && "@[54rem]:col-span-2")}>
              <ItemLink to={to}>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-ink" aria-hidden>
                  <Icon className="size-[18px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm leading-snug font-semibold">{title}</span>
                  <span className="line-clamp-3 text-xs text-muted-foreground [overflow-wrap:anywhere]">{detail}</span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-ink">
                  <span className={cn("@max-[21rem]:sr-only", items.length > 2 && items.length !== 4 && "@[54rem]:@max-[84rem]:sr-only")}>{action}</span>
                  <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </span>
              </ItemLink>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
