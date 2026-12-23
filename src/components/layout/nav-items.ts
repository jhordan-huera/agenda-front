import {
  BarChart3,
  Building2,
  ChartNoAxesCombined,
  CalendarDays,
  Clock,
  ConciergeBell,
  Contact,
  CreditCard,
  Gift,
  History,
  LayoutDashboard,
  MessageCircle,
  Settings,
  Tags,
  UserCog,
  Users,
  WalletCards,
  type AppIcon,
} from "@/components/icons";
import type { Permission } from "@/lib/permissions";

export interface NavItem {
  to: string;
  label: string;
  icon: AppIcon;
  /** Sólo activo en coincidencia exacta (para /dashboard). */
  end?: boolean;
  /** Permiso necesario para ver la sección. */
  permission?: Permission;
  /** Sólo en negocios con varias agendas (plan Business). */
  multiAgenda?: boolean;
  /** Sólo en negocios con la tarjeta de fidelización habilitada por el super admin (spec 052, migración 060). */
  loyalty?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { to: "/dashboard", label: "Inicio", icon: LayoutDashboard, end: true },
  { to: "/dashboard/calendar", label: "Agenda", icon: CalendarDays },
  { to: "/dashboard/clients", label: "Clientes", icon: Users },
  { to: "/dashboard/services", label: "Servicios", icon: ConciergeBell, permission: "services.manage" },
  { to: "/dashboard/professionals", label: "Profesionales", icon: Contact, permission: "professionals.manage", multiAgenda: true },
  { to: "/dashboard/schedule", label: "Horarios", icon: Clock, permission: "schedule.manage" },
  { to: "/dashboard/reports", label: "Reportes", icon: BarChart3, permission: "reports.view" },
  // La tarjeta de fidelización (spec 052): el propietario y los administradores.
  { to: "/dashboard/fidelizacion", label: "Fidelización", icon: Gift, permission: "loyalty.manage", loyalty: true },
  { to: "/dashboard/settings", label: "Configuración", icon: Settings },
];

/** Lo pendiente de una página del menú (spec 067): el número del globito y lo que dice el lector de pantalla. */
export interface NavPending {
  count: number;
  label: string;
}

/** Un grupo del menú, con su título (spec 036). */
export interface NavGroup {
  label: string;
  items: NavItem[];
}

/** Panel de plataforma (super admin), en tres grupos (spec 036). */
export const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    label: "Principal",
    items: [
      { to: "/admin", label: "Resumen", icon: LayoutDashboard, end: true },
      // Sólo cifras (spec 035): las citas de un negocio se ven en su modo soporte.
      { to: "/admin/calendar", label: "Calendario", icon: CalendarDays },
      { to: "/admin/analytics", label: "Analítica", icon: ChartNoAxesCombined },
    ],
  },
  {
    label: "Negocios",
    items: [
      { to: "/admin/businesses", label: "Negocios", icon: Building2 },
      // El cobro de las mensualidades (spec 029).
      { to: "/admin/billing", label: "Cobros", icon: WalletCards },
      { to: "/admin/plans", label: "Planes", icon: CreditCard },
      { to: "/admin/categories", label: "Categorías", icon: Tags },
      // Los negocios a quienes ofrecer Agenda360 (spec 075).
      { to: "/admin/prospects", label: "Prospectos", icon: Contact },
    ],
  },
  {
    label: "Sistema",
    items: [
      { to: "/admin/users", label: "Usuarios", icon: UserCog },
      { to: "/admin/activity", label: "Actividad", icon: History },
      // Lo que envía el WhatsApp del equipo, como un chat (spec 074).
      { to: "/admin/whatsapp", label: "WhatsApp", icon: MessageCircle },
      { to: "/admin/settings", label: "Configuración", icon: Settings },
    ],
  },
];
