import { lazy, Suspense, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { CalendarDays, LayoutDashboard, Menu, Plus, Users, type AppIcon } from "@/components/icons";
import { useCurrentBusiness } from "@/hooks/queries/use-account";
import { useBusinessNow } from "@/hooks/use-business-now";
import { cn } from "@/lib/utils";
import type { AppointmentDefaults } from "@/features/appointments/appointment-form-dialog";
import { quickCreateDefaults } from "./quick-create-defaults";

const QuickCreate = lazy(() => import("./quick-create"));

const ITEM =
  "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[0.6875rem] leading-tight font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 max-[300px]:text-[0.625rem]";

/**
 * La barra de abajo del panel en el celular y la tableta (spec 083): lo de todos los días a un toque, «+» para agendar desde cualquier pantalla y
 * «Más», que abre el menú completo. Se esconde mientras se escribe (src/index.css) para no tapar el campo con el teclado abierto.
 */
export function BottomBar({ onOpenMenu, menuOpen }: { onOpenMenu: () => void; menuOpen: boolean }) {
  const { pathname, search } = useLocation();
  const { data: business } = useCurrentBusiness();
  const today = useBusinessNow(business?.timezone).date;
  const [request, setRequest] = useState<{ id: number; defaults: AppointmentDefaults } | null>(null);

  const link = (to: string, label: string, Icon: AppIcon, end = false) => {
    const active = end ? pathname === to : pathname.startsWith(to);
    return (
      <Link to={to} aria-current={active ? "page" : undefined} className={cn(ITEM, active ? "text-ink" : "text-muted-foreground")}>
        <Icon className="size-[22px]" aria-hidden /> {label}
      </Link>
    );
  };
  const known = pathname === "/dashboard" || pathname.startsWith("/dashboard/calendar") || pathname.startsWith("/dashboard/clients");

  return (
    <>
      <nav
        aria-label="Accesos rápidos"
        className="bottom-bar fixed inset-x-0 bottom-0 z-30 border-t bg-background px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-20px_rgb(16_24_40/0.35)] lg:hidden print:hidden"
      >
        <div className="mx-auto flex max-w-lg items-center gap-1">
          {link("/dashboard", "Inicio", LayoutDashboard, true)}
          {link("/dashboard/calendar", "Agenda", CalendarDays)}
          <button
            type="button"
            aria-label="Nueva cita"
            aria-haspopup="dialog"
            onClick={() => setRequest((current) => ({ id: (current?.id ?? 0) + 1, defaults: quickCreateDefaults(pathname, search, today) }))}
            className="mx-1 flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground transition-transform outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95 motion-reduce:active:scale-100 max-[300px]:size-11"
          >
            <Plus className="size-6" aria-hidden />
          </button>
          {link("/dashboard/clients", "Clientes", Users)}
          <button type="button" aria-haspopup="dialog" aria-expanded={menuOpen} onClick={onOpenMenu} className={cn(ITEM, known ? "text-muted-foreground" : "text-ink")}>
            <Menu className="size-[22px]" aria-hidden /> Más
          </button>
        </div>
      </nav>
      {request && (
        <Suspense fallback={null}>
          <QuickCreate request={request} />
        </Suspense>
      )}
    </>
  );
}

/** Lo que `AppShell` le da a la barra: cómo abrir el menú y si está abierto. */
export type RenderBottomBar = (menu: { open: boolean; onOpen: () => void }) => ReactNode;
