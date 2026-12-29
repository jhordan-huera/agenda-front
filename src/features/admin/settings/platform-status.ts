import { plural } from "@/lib/format";
import type { ISODate, PlatformSettings, PlatformStats, WhatsAppTeamStatus } from "@/types";
import { healthTiles } from "../overview/health-tiles";

/** Las partes de «Configuración» (spec 081): van en la dirección (`?seccion=`). */
export const SECTIONS = [
  { value: "general", label: "General" },
  { value: "cobros", label: "Cuentas de cobro" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "equipo", label: "Equipo de la plataforma" },
  { value: "apariencia", label: "Apariencia" },
  { value: "avisos", label: "Avisos en el celular" },
  { value: "cuenta", label: "Tu cuenta" },
] as const;
export type Section = (typeof SECTIONS)[number]["value"];
export const sectionOf = (value: string | null): Section => SECTIONS.find((section) => section.value === value)?.value ?? "general";

export interface StatusItem {
  key: string;
  label: string;
  text: string;
  ready: boolean;
  /** A dónde lleva: otra parte de esta página o una dirección. */
  section?: Section;
  to?: string;
}

interface Sources {
  settings: PlatformSettings | undefined;
  accounts: number | undefined;
  chip: WhatsAppTeamStatus | undefined;
  health: PlatformStats["health"] | undefined;
  today: ISODate;
}

/** «Estado de la plataforma» (spec 081): lo que hace falta para que todo funcione. Lo que no se pudo leer no sale. */
export function platformStatus({ settings, accounts, chip, health, today }: Sources): StatusItem[] {
  const items: StatusItem[] = [];
  // Cerrado también es una decisión: no falta nada.
  if (settings) items.push({ key: "signup", label: "Registro", text: settings.allowPublicSignup ? "Abierto" : "Cerrado", ready: true });
  if (accounts !== undefined) items.push({ key: "accounts", label: "Cuentas de cobro", text: accounts > 0 ? plural(accounts, "cuenta", "cuentas") : "Falta una", ready: accounts > 0, section: "cobros" });
  if (chip) items.push({ key: "chip", label: "Chip de WhatsApp", text: chip.state === "linked" ? "Vinculado" : "Sin vincular", ready: chip.state === "linked", section: "whatsapp" });
  if (health) {
    const tiles = healthTiles(health, today, undefined);
    const bad = (key: string) => ["bad", "warn"].includes(tiles.find((tile) => tile.key === key)?.status ?? "ok");
    const email = bad("emails") || bad("quota");
    items.push({ key: "email", label: "Correo", text: email ? "Para revisar" : "Funcionando", ready: !email, to: email ? "/admin/activity?emails=fallidos" : "/admin/activity?emails=hoy" });
    items.push({ key: "backup", label: "Copias", text: bad("backup") ? (health.backup ? "Para revisar" : "Sin copias") : "Al día", ready: !bad("backup"), to: "/admin#salud" });
    if (health.prospectsKey !== undefined) {
      items.push({ key: "prospects", label: "Aviso de prospectos", text: health.prospectsKey ? "Listo" : "Falta la clave", ready: health.prospectsKey, to: "/admin/prospects" });
    }
  }
  return items;
}
