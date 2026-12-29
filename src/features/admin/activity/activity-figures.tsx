import { formatCount, plural } from "@/lib/format";
import type { ActivityDay, PlatformStats } from "@/types";
import { useAdminChartColors } from "../admin-chart-colors";
import { FIGURE_ROW, FigureCard, FigureChip } from "../figure-card";
import { Sparkline } from "../overview/sparkline";
import type { SummaryAction } from "./today-summary";

interface ActivityFiguresProps {
  health: PlatformStats["health"];
  /** undefined mientras llegan o con una API que no los trae. */
  days: ActivityDay[] | undefined;
  onAction: (action: SummaryAction) => void;
}

/** Las cifras de «Actividad» (spec 081): lo de hoy, con los 14 días en su mini gráfica. Los emails y los intentos abren su pestaña. */
export function ActivityFigures({ health, days, onAction }: ActivityFiguresProps) {
  const { colors } = useAdminChartColors();
  const { emailsToday, emailsByDay, security } = health;
  const line = (values: number[]) => <Sparkline values={values} color={colors.series} fill={colors.soft} className="h-8 sm:h-9" />;
  const today = days?.at(-1);
  return (
    <section aria-label="Cifras de hoy" className={FIGURE_ROW}>
      {days && today && (
        <FigureCard label="Acciones hoy" value={formatCount(today.actions)} chip={<FigureChip>{formatCount(days.reduce((sum, day) => sum + day.actions, 0))} en 14 días</FigureChip>}>
          {line(days.map((day) => day.actions))}
        </FigureCard>
      )}
      <FigureCard
        label="Emails de hoy"
        value={formatCount(emailsToday.sent)}
        chip={
          emailsToday.failed > 0 ? (
            <FigureChip tone="bad">{plural(emailsToday.failed, "fallido", "fallidos")}</FigureChip>
          ) : emailsToday.queued > 0 ? (
            <FigureChip>{formatCount(emailsToday.queued)} en cola</FigureChip>
          ) : (
            <FigureChip tone="good">0 fallidos</FigureChip>
          )
        }
        spoken={emailsToday.failed > 0 ? "Ver los fallidos" : "Ver los de hoy"}
        opens="tab"
        onClick={() => onAction({ label: "Ver", tab: "emails", emailFilter: emailsToday.failed > 0 ? "failed" : "today" })}
      >
        {line(emailsByDay.map((day) => day.sent))}
      </FigureCard>
      <FigureCard
        label="Intentos fallidos"
        value={formatCount(security.failedLogins24h)}
        chip={security.accountsOnAlert > 0 ? <FigureChip tone="bad">{security.accountsOnAlert} en alerta</FigureChip> : <FigureChip tone="good">sin alertas</FigureChip>}
        spoken="De inicio de sesión, en 24 horas. Ver en Seguridad"
        opens="tab"
        onClick={() => onAction({ label: "Ver", tab: "security", onlyFailed: true })}
      >
        {days && line(days.map((day) => day.failedLogins))}
      </FigureCard>
    </section>
  );
}
