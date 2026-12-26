import { LogOut, PanelLeftClose, PanelLeftOpen, type AppIcon } from "@/components/icons";
import type { ReactElement } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useSidebarCollapse } from "./sidebar-collapse-context";

/**
 * Encogido, el nombre de un icono al pasar el ratón o al llegar con el teclado, a la derecha. Completo, el
 * nombre ya está escrito y no hace falta. El icono lleva además su `aria-label` para los lectores de pantalla.
 */
export function RailTooltip({ label, children }: { label: string; children: ReactElement }) {
  const { collapsed } = useSidebarCollapse();
  if (!collapsed) return children;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={8}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

/** Los enlaces y las acciones comparten el mismo movimiento, sin desplazar los contadores. */
export function SidebarItemContent({ icon: Icon, label }: { icon: AppIcon; label: string }) {
  const { collapsed } = useSidebarCollapse();
  return (
    <>
      <Icon
        aria-hidden
        className={cn(
          "size-4 shrink-0 motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out motion-safe:group-hover/nav:scale-110",
          !collapsed && "motion-safe:group-hover/nav:translate-x-0.5",
        )}
      />
      {!collapsed && (
        <span className="motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out motion-safe:group-hover/nav:translate-x-1">
          {label}
        </span>
      )}
    </>
  );
}

function SidebarAction({ icon, label, onClick }: { icon: AppIcon; label: string; onClick: () => void }) {
  const { collapsed } = useSidebarCollapse();
  return (
    <RailTooltip label={label}>
      <Button
        variant="ghost"
        aria-label={collapsed ? label : undefined}
        className={cn(
          "group/nav rounded-xl text-muted-foreground hover:text-sidebar-accent-foreground",
          collapsed ? "mx-auto flex size-10 p-0" : "w-full justify-start gap-3 lg:h-8",
        )}
        onClick={onClick}
      >
        <SidebarItemContent icon={icon} label={label} />
      </Button>
    </RailTooltip>
  );
}

/** En el cajón del celular solo se muestra la acción de cerrar sesión. */
export function SidebarActions({ onSignOut }: { onSignOut: () => void }) {
  const { collapsed, toggle } = useSidebarCollapse();
  return (
    <>
      <SidebarAction icon={LogOut} label="Cerrar sesión" onClick={onSignOut} />
      {toggle && (
        <SidebarAction icon={collapsed ? PanelLeftOpen : PanelLeftClose} label={collapsed ? "Mostrar menú" : "Ocultar menú"} onClick={toggle} />
      )}
    </>
  );
}
