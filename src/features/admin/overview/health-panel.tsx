import { ArrowRight, CircleAlert, CircleCheck, CircleHelp, CircleX, type AppIcon } from "@/components/icons";
import { Link } from "react-router";
import { formatDate, plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PlatformStats } from "@/types";
import { useAdminChartColors } from "../admin-chart-colors";
import type { HealthTile, Status } from "./health-tiles";
import { HEALTH_ID } from "./overview";
import { Panel, PANEL_LINK } from "./panel";

const STATUS: Record<Status, { icon: AppIcon; label: string; className: string; bar: string }> = {
  ok: { icon: CircleCheck, label: "Bien", className: "text-emerald-700 dark:text-emerald-400", bar: "bg-emerald-600 dark:bg-emerald-400" },
  warn: { icon: CircleAlert, label: "Revisar", className: "text-amber-700 dark:text-amber-400", bar: "bg-amber-500 dark:bg-amber-400" },
  bad: { icon: CircleX, label: "Problema", className: "text-rose-700 dark:text-rose-400", bar: "bg-rose-600 dark:bg-rose-400" },
  unknown: { icon: CircleHelp, label: "Sin datos", className: "text-muted-foreground", bar: "bg-muted-foreground" },
};

/** Los emails de 14 días, en pequeño: los enviados y, encima, los que fallaron. */
function EmailBars({ days }: { days: PlatformStats["health"]["emailsByDay"] }) {
  const { colors } = useAdminChartColors();
  const max = Math.max(1, ...days.map((day) => day.sent + day.failed));
  const sent = days.reduce((sum, day) => sum + day.sent, 0);
  const failed = days.reduce((sum, day) => sum + day.failed, 0);
  return (
    <div role="img" aria-label={`En 14 días: ${plural(sent, "enviado", "enviados")} y ${plural(failed, "fallido", "fallidos")}.`} className="flex h-6 items-end gap-0.5">
      {days.map((day, index) => (
        <span key={day.date} title={`${formatDate(day.date, "d MMM")}: ${day.sent} · ${plural(day.failed, "fallido", "fallidos")}`} className="panel-grow-y flex h-full min-w-0 flex-1 flex-col justify-end">
          <span style={{ height: `${(day.failed / max) * 100}%`, backgroundColor: colors.failed }} />
          <span className="min-h-px" style={{ height: `${(day.sent / max) * 100}%`, backgroundColor: index === days.length - 1 ? colors.series : colors.soft }} />
        </span>
      ))}
    </div>
  );
}

/** «Salud del sistema» en una sola tarjeta partida en seis (spec 080): cada una con su estado en ícono y texto. */
export function HealthPanel({ tiles, emailsByDay }: { tiles: HealthTile[]; emailsByDay?: PlatformStats["health"]["emailsByDay"] }) {
  const warnings = tiles.filter((tile) => tile.status === "warn" || tile.status === "bad").length;
  const worst: Status = tiles.some((tile) => tile.status === "bad") ? "bad" : warnings > 0 ? "warn" : "ok";
  const Summary = STATUS[worst].icon;
  return (
    <Panel
      id={HEALTH_ID}
      title="Salud del sistema"
      className="overflow-hidden pb-0"
      aside={
        <span className={cn("inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold", STATUS[worst].className)}>
          <Summary className="size-4" aria-hidden /> {worst === "ok" ? "Todo bien" : plural(warnings, "aviso", "avisos")}
        </span>
      }
    >
      <div className="@container -mx-4 mt-3 sm:-mx-5">
      <ul className="grid grid-cols-2 gap-px border-t bg-foreground/10 @2xl:grid-cols-3 @5xl:grid-cols-6">
        {tiles.map((tile) => {
          const status = STATUS[tile.status];
          return (
            <li key={tile.key} className={cn("flex min-w-0 flex-col gap-0.5 bg-card px-4 py-3.5 sm:px-5 @5xl:px-3.5", tile.status === "bad" && "bg-rose-50 dark:bg-rose-500/10")}>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <status.icon className={cn("size-4 shrink-0", status.className)} aria-hidden />
                <span className="min-w-0">{tile.title}</span>
                {tile.status === "ok" ? <span className="sr-only">: {status.label}</span> : <span className={cn("ml-auto shrink-0 font-semibold @max-2xl:sr-only @5xl:sr-only", status.className)}>{status.label}</span>}
              </p>
              <p className="mt-0.5 leading-snug font-bold [overflow-wrap:anywhere]">{tile.main}</p>
              {tile.detail && <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">{tile.detail}</p>}
              <div className="space-y-1.5 pt-1.5 empty:hidden">
                {tile.share !== undefined && (
                  <div className="h-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                    <div className={cn("panel-grow-x h-full rounded-full", status.bar)} style={{ width: `${Math.min(100, Math.max(2, tile.share * 100))}%` }} />
                  </div>
                )}
                {tile.key === "emails" && emailsByDay && <EmailBars days={emailsByDay} />}
                {tile.link && (
                  <Link to={tile.link} className={PANEL_LINK}>
                    {tile.linkLabel ?? "Ver detalle"} <ArrowRight className="size-3.5" aria-hidden />
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      </div>
    </Panel>
  );
}
