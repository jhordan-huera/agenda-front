import { DEFAULT_TIMEZONE } from "@/lib/constants/app";
import { toZonedDate } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/permissions";
import { addMonthsISO, daysBetween } from "@/lib/time";
import type { AccountDay, AdminUserSummary, BusinessRole, ISODate } from "@/types";

/** Lo que «Usuarios» calcula con la lista de cuentas (spec 081). Sin React, para comprobarlo con `npm run check:admin-modules`. */

const MONTHS = 6;
/** «Esta semana»: hoy y los seis días de antes. */
const WEEK_DAYS = 7;

const isTeam = ({ user }: AdminUserSummary) => !user.platformRole;
const createdMonth = ({ user }: AdminUserSummary) => toZonedDate(user.createdAt).slice(0, 7);

export interface AccountFigures {
  total: number;
  /** Creadas este mes. */
  fresh: number;
  /** Cuántas había al final de cada uno de los seis últimos meses. */
  byMonth: number[];
  /** De los negocios, activas y las que entraron en los últimos siete días; null con una API que no lo trae. */
  week: { entered: number; of: number } | null;
}

export function accountFigures(rows: AdminUserSummary[], today: ISODate): AccountFigures {
  const months = Array.from({ length: MONTHS }, (_, index) => addMonthsISO(`${today.slice(0, 7)}-01`, index + 1 - MONTHS).slice(0, 7));
  const active = rows.filter((row) => isTeam(row) && row.user.isActive);
  const entered = active.filter(({ lastSignInAt }) => lastSignInAt && daysBetween(toZonedDate(lastSignInAt), today) < WEEK_DAYS).length;
  return {
    total: rows.length,
    fresh: rows.filter((row) => createdMonth(row) === today.slice(0, 7)).length,
    byMonth: months.map((month) => rows.filter((row) => createdMonth(row) <= month).length),
    week: rows.some(({ lastSignInAt }) => lastSignInAt === undefined) ? null : { entered, of: active.length },
  };
}

const PLURAL: Record<BusinessRole, string> = { owner: "Propietarios", admin: "Administradores", staff: ROLE_LABELS.staff, professional: "Profesionales" };
/** Con varios negocios, su rol más alto. */
const ORDER: BusinessRole[] = ["owner", "admin", "staff", "professional"];

export interface RoleCount {
  key: string;
  label: string;
  count: number;
}

/** Las cuentas por rol, cada una vez; los que no tienen a nadie no salen. */
export function byRole(rows: AdminUserSummary[]): RoleCount[] {
  const roleOf = (row: AdminUserSummary) => (row.user.platformRole ? "super" : (ORDER.find((role) => row.memberships.some((membership) => membership.role === role)) ?? "none"));
  const all = [...ORDER.map((role) => ({ key: role as string, label: PLURAL[role] })), { key: "super", label: "Super admin" }, { key: "none", label: "Sin negocio" }];
  return all.map((role) => ({ ...role, count: rows.filter((row) => roleOf(row) === role.key).length })).filter(({ count }) => count > 0);
}

/** «09:12», en la hora de Ecuador. */
const clock = (iso: string) => new Intl.DateTimeFormat("es-EC", { timeZone: DEFAULT_TIMEZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));

/** «Hoy, 09:12», «Ayer», «Hace 3 días» o «Nunca»; null con una API que no lo trae. */
export function lastSeenText(lastSignInAt: string | null | undefined, today: ISODate): string | null {
  if (lastSignInAt === undefined) return null;
  if (lastSignInAt === null) return "Nunca";
  const days = daysBetween(toZonedDate(lastSignInAt), today);
  return days <= 0 ? `Hoy, ${clock(lastSignInAt)}` : days === 1 ? "Ayer" : `Hace ${days} días`;
}

/** Desde cuántos días contados hay gráfica: con menos, una línea no dice nada. */
export const MIN_DAYS = 3;
/** Los días contados sin el de hoy, que va a medias, y el promedio. */
export function daysSummary(days: AccountDay[], today: ISODate): { closed: AccountDay[]; average: number } {
  const closed = days.filter(({ date }) => date < today);
  return { closed, average: closed.length ? closed.reduce((sum, { accounts }) => sum + accounts, 0) / closed.length : 0 };
}
