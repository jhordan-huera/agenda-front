import { useId } from "react";
import { NavLink } from "react-router";
import { CountBadge } from "@/components/shared/count-badge";
import { cn } from "@/lib/utils";
import type { NavGroup, NavPending } from "./nav-items";
import { RailTooltip, SidebarItemContent } from "./sidebar-collapse";
import { useSidebarCollapse } from "./sidebar-collapse-context";

interface SidebarNavProps {
  groups: NavGroup[];
  label: string;
  pending?: Record<string, NavPending>;
  onNavigate?: () => void;
}

/**
 * Las páginas del menú, en grupos con su título (spec 036). Encogido, sólo los iconos: el nombre sale al
 * pasar el ratón o con el teclado, y los títulos se vuelven una línea fina.
 *
 * `pending`: lo pendiente de cada página, por su dirección (spec 067). El globito va al final de la fila;
 * encogido, en la esquina del icono, y la ayuda dice qué es.
 */
export function SidebarNav({ groups, label, pending, onNavigate }: SidebarNavProps) {
  const { collapsed } = useSidebarCollapse();
  const baseId = useId();

  return (
    <nav aria-label={label} className="flex-1 overflow-x-hidden overflow-y-auto px-3 py-1.5">
      {groups.map((group, index) => {
        const titleId = `${baseId}-${index}`;
        return (
          <div key={group.label} role="group" aria-labelledby={titleId} className={cn(index > 0 && (collapsed ? "mt-2" : "mt-2.5"))}>
            {collapsed ? (
              <>
                <span id={titleId} className="sr-only">
                  {group.label}
                </span>
                {index > 0 && <span aria-hidden className="mx-auto mb-2 block h-px w-6 bg-sidebar-border" />}
              </>
            ) : (
              <p id={titleId} className="px-3 pb-1 text-[11px] font-semibold tracking-[0.08em] whitespace-nowrap text-muted-foreground uppercase">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map(({ to, label: itemLabel, icon: Icon, end }) => {
                const waiting = pending?.[to]?.count ? pending[to] : null;
                return (
                  <RailTooltip key={to} label={waiting ? `${itemLabel}: ${waiting.label}` : itemLabel}>
                    <NavLink
                      to={to}
                      end={end}
                      onClick={onNavigate}
                      aria-label={waiting ? `${itemLabel}, ${waiting.label}` : collapsed ? itemLabel : undefined}
                      // Una clase fija, no una función: la ayuda del menú encogido (Slot de Radix) sólo junta textos.
                      // La página actual (aria-current, que pone NavLink) va en el tono pálido de la marca.
                      className={cn(
                        "group/nav relative flex h-10 items-center rounded-xl text-[0.9375rem] whitespace-nowrap text-sidebar-foreground transition-colors duration-150 ease-out outline-none hover:bg-muted hover:text-sidebar-accent-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
                        "aria-[current=page]:bg-sidebar-accent aria-[current=page]:font-semibold aria-[current=page]:text-sidebar-accent-foreground aria-[current=page]:hover:bg-sidebar-accent aria-[current=page]:hover:text-sidebar-accent-foreground",
                        "aria-[current=page]:before:absolute aria-[current=page]:before:left-0 aria-[current=page]:before:h-4 aria-[current=page]:before:w-[3px] aria-[current=page]:before:rounded-full aria-[current=page]:before:bg-current",
                        collapsed ? "w-10 justify-center" : "gap-3 px-3 lg:h-9",
                      )}
                    >
                      <SidebarItemContent icon={Icon} label={itemLabel} />
                      {waiting && (
                        <CountBadge count={waiting.count} className={collapsed ? "absolute top-0.5 right-0 ring-2 ring-sidebar" : "ml-auto"} />
                      )}
                    </NavLink>
                  </RailTooltip>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );
}
