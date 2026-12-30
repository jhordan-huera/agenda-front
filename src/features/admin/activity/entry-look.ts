import { isFailedLogin } from "@/features/activity/audit-filters";
import type { AuditEntityType } from "@/types";

/** El color del ícono: rojo, un intento fallido; ámbar, algo que pide tu atención; verde, dinero o servicio de vuelta; gris, las sesiones. */
export type EntryTone = "brand" | "good" | "warn" | "bad" | "quiet";
export type EntryIcon = "money" | "plan" | "add" | "remove" | "edit" | "alert" | "message" | "session" | "settings" | "calendar" | "person" | "gift" | "ban" | "check";

const WARN = new Set([
  "subscription.plan_change_requested",
  "platform.billing_receipt_uploaded",
  "platform.billing_charge_rejected",
  "platform.business_suspended",
  "platform.user_disabled",
  "platform.whatsapp_team_logged_out",
  "session.temporary_password_requested",
]);
const GOOD = new Set([
  "platform.billing_charge_paid",
  "platform.billing_charge_paid_other",
  "platform.plan_change_approved",
  "platform.business_reactivated",
  "platform.user_enabled",
  "platform.whatsapp_team_linked",
  "appointment.paid",
]);
const BAD = new Set(["session.second_factor_failed", "patient_account.login_failed", "patient_account.locked"]);

/** El dibujo según lo que se hizo; el primero que coincide gana. */
const ICONS: [RegExp, EntryIcon][] = [
  [/billing_|\.paid$|payment_|receipt|plan_prices/, "money"],
  [/plan_change/, "plan"],
  [/suspended|disabled|blocked$|locked$/, "ban"],
  [/reactivated|user_enabled/, "check"],
  [/whatsapp/, "message"],
  [/referral|referred/, "gift"],
  [/(created|added|invited|imported|joined|booked_online)$/, "add"],
  [/(deleted|removed|cancelled|archived|left)$/, "remove"],
];

const BY_TYPE: Partial<Record<AuditEntityType, EntryIcon>> = {
  session: "session",
  platform: "settings",
  schedule: "calendar",
  appointment: "calendar",
  client: "person",
  team: "person",
  user: "person",
  loyalty: "gift",
};

/** Cómo se ve una entrada en la línea de tiempo de /admin → Actividad (spec 081). Lo que no se conoce sale como un cambio. */
export function entryLook({ action, entityType }: { action: string; entityType: AuditEntityType }): { icon: EntryIcon; tone: EntryTone } {
  if (isFailedLogin(action) || BAD.has(action)) return { icon: "alert", tone: "bad" };
  const icon = (entityType === "session" ? undefined : ICONS.find(([pattern]) => pattern.test(action))?.[1]) ?? BY_TYPE[entityType] ?? "edit";
  const tone = WARN.has(action) ? "warn" : GOOD.has(action) ? "good" : entityType === "session" ? "quiet" : "brand";
  return { icon, tone };
}
