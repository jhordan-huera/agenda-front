import { Database, DatabaseBackup, Gauge, Mail, ShieldAlert, Timer, type AppIcon } from "@/components/icons";
import { capitalize, formatShortDate, plural, toZonedDate } from "@/lib/format";
import type { ISODate, PlatformStats } from "@/types";
import { daysSince } from "../sales-lists";

/**
 * La salud del sistema (spec 006), para su tarjeta y para «Por resolver» (spec 080): emails de hoy, el cupo de Gmail (spec 015), el
 * cron, la copia de seguridad, lo que ocupa la base (spec 024) y los intentos fallidos de inicio de sesión.
 */
export type Status = "ok" | "warn" | "bad" | "unknown";

/**
 * Umbrales de la spec 006. La copia es diaria desde el 2026-11-11 (antes, semanal: 8 y 15 días): en ámbar si
 * falta una, en rojo si faltan tres seguidas.
 */
const CRON_WARN_MINUTES = 30;
const CRON_BAD_MINUTES = 120;
const BACKUP_WARN_DAYS = 1;
const BACKUP_BAD_DAYS = 3;
/** Cupo de Gmail (spec 015): en ámbar desde el 80 % del cupo; en rojo al llegar al límite del paciente. */
const QUOTA_WARN_SHARE = 0.8;
/** Base de datos: en ámbar desde el 70 % del tope (como el aviso de ntfy de la copia, 350 de 500 MB); en rojo desde el 90 %. */
const DATABASE_WARN_SHARE = 0.7;
const DATABASE_BAD_SHARE = 0.9;

export interface HealthTile {
  key: string;
  icon: AppIcon;
  title: string;
  status: Status;
  main: string;
  detail: string;
  /** Cuánto del tope lleva (0 a 1), para su barrita. */
  share?: number;
  /**
   * «Ver detalle»: la pantalla con el detalle de la tarjeta (la de la base, sólo para el super admin principal;
   * la lista de los emails de hoy).
   */
  link?: string;
  /** El texto del enlace, si no es «Ver detalle». */
  linkLabel?: string;
}

/** "hace 4 min", "hace 3 h", "hace 2 días". */
function ago(iso: string): string {
  const minutes = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  return hours < 48 ? `hace ${hours} h` : `hace ${Math.round(hours / 24)} días`;
}

const formatSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1).replace(".0", "").replace(".", ",")} MB`;

/** El cupo de Gmail: los envíos de 24 h frente al cupo y los que esperan (copias y avisos, después lo del paciente). */
function quotaTile({ quota, sent24h, patientLimit, waiting }: PlatformStats["health"]["emailQuota"]): HealthTile {
  const waitingTotal = waiting.patient + waiting.business;
  return {
    key: "quota",
    icon: Gauge,
    title: "Cupo de Gmail",
    status: sent24h >= patientLimit ? "bad" : sent24h >= quota * QUOTA_WARN_SHARE || waitingTotal > 0 ? "warn" : "ok",
    main: `${sent24h} de ${quota}`,
    share: quota > 0 ? sent24h / quota : undefined,
    detail:
      waitingTotal > 0
        ? `${plural(waitingTotal, "espera", "esperan")} cupo: ${waiting.patient} al paciente · ${waiting.business} al negocio`
        : "En 24 h, ninguno espera",
  };
}

/**
 * Lo que ocupa la base de datos frente al tope del plan de Supabase. `link`: «Ver detalle» lleva a la
 * pantalla «Base de datos» (spec 024), sólo para el super admin principal.
 */
function databaseTile(database: PlatformStats["health"]["database"], link: string | undefined): HealthTile {
  if (!database) {
    return { key: "database", icon: Database, title: "Base de datos", status: "unknown", main: "No se pudo medir", detail: "Vuelve a intentarlo más tarde", link };
  }
  const share = database.sizeBytes / database.limitBytes;
  return {
    key: "database",
    icon: Database,
    title: "Base de datos",
    link,
    status: share >= DATABASE_BAD_SHARE ? "bad" : share >= DATABASE_WARN_SHARE ? "warn" : "ok",
    main: `${formatSize(database.sizeBytes)} de ${formatSize(database.limitBytes)}`,
    share,
    detail:
      share >= DATABASE_WARN_SHARE
        ? `${Math.round(share * 100)} % del plan: toca pasar a un plan mayor de Supabase`
        : `${Math.max(1, Math.round(share * 100))} % del plan gratuito`,
  };
}

export function healthTiles(health: PlatformStats["health"], today: ISODate, databaseLink: string | undefined): HealthTile[] {
  const { emailsToday, emailQuota, cron, backup, database, security } = health;
  const cronMinutes = cron.lastRunAt ? (Date.now() - Date.parse(cron.lastRunAt)) / 60_000 : null;
  const backupDays = backup ? daysSince(backup.ranAt, today) : null;
  return [
    {
      key: "emails",
      icon: Mail,
      title: "Emails de hoy",
      status: emailsToday.failed > 0 ? "warn" : "ok",
      main: plural(emailsToday.sent, "enviado", "enviados"),
      detail: `${plural(emailsToday.failed, "fallido", "fallidos")} · ${emailsToday.queued} en cola`,
      // Con fallidos, directo a ellos; si no, los de hoy (/admin → Actividad, la lista de emails).
      link: `/admin/activity?emails=${emailsToday.failed > 0 ? "fallidos" : "hoy"}`,
      linkLabel: emailsToday.failed > 0 ? "Ver los fallidos" : "Ver emails",
    },
    // Una API anterior a la spec 015 no lo trae.
    ...(emailQuota ? [quotaTile(emailQuota)] : []),
    {
      key: "cron",
      icon: Timer,
      title: "Cron",
      status:
        cronMinutes === null ? "warn" : cron.failures > 0 || cronMinutes > CRON_BAD_MINUTES ? "bad" : cronMinutes > CRON_WARN_MINUTES ? "warn" : "ok",
      main: cron.lastRunAt ? capitalize(ago(cron.lastRunAt)) : "Sin pasadas",
      detail: cron.failures > 0 ? `${plural(cron.failures, "error", "errores")} en la última pasada` : cron.lastRunAt ? "Sin errores" : "",
    },
    {
      key: "backup",
      icon: DatabaseBackup,
      title: "Copia de seguridad",
      status: !backup
        ? "warn"
        : !backup.ok || (backupDays ?? 0) > BACKUP_BAD_DAYS
          ? "bad"
          : (backupDays ?? 0) > BACKUP_WARN_DAYS
            ? "warn"
            : "ok",
      main: backup ? `${backup.ok ? "" : "Falló: "}${capitalize(formatShortDate(toZonedDate(backup.ranAt)))}` : "Sin copias todavía",
      detail: backup
        ? backup.ok
          ? `${ago(backup.ranAt)}${backup.sizeBytes ? ` · ${formatSize(backup.sizeBytes)}` : ""}`
          : backup.error || ago(backup.ranAt)
        : "La próxima, a las 03:00, quedará anotada",
    },
    // Una API anterior a esta tarjeta no trae `database` (undefined): no se muestra.
    ...(database === undefined ? [] : [databaseTile(database, databaseLink)]),
    {
      key: "security",
      icon: ShieldAlert,
      title: "Seguridad",
      status: security.accountsOnAlert > 0 ? "bad" : "ok",
      main: plural(security.failedLogins24h, "intento fallido", "intentos fallidos"),
      detail:
        security.accountsOnAlert > 0
          ? `${plural(security.accountsOnAlert, "cuenta", "cuentas")} con 10 o más en la última hora`
          : "En 24 h, ninguna cuenta en alerta",
    },
  ];
}

/** Lo que está en rojo, para «Por resolver». */
export const problemsOf = (tiles: HealthTile[]) => tiles.filter((tile) => tile.status === "bad").map((tile) => tile.title);
