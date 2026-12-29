import { formatCount, plural } from "@/lib/format";
import type { WhatsAppTeamMonth, WhatsAppTeamStatus } from "@/types";
import { useAdminChartColors } from "../admin-chart-colors";
import { FIGURE_ROW, FigureCard, FigureChip, ShareBar } from "../figure-card";
import { Sparkline } from "../overview/sparkline";

/** Las cifras del chip este mes (spec 081). Sólo se sabe si un mensaje salió o falló, no si lo leyeron. */
export function MonthFigures({ month, status }: { month: WhatsAppTeamMonth; status: WhatsAppTeamStatus | undefined }) {
  const { colors } = useAdminChartColors();
  const total = (key: "sent" | "failed" | "received") => month.days.reduce((sum, day) => sum + day[key], 0);
  const line = (key: "sent" | "failed" | "received") => <Sparkline values={month.days.map((day) => day[key])} color={colors.series} fill={colors.soft} className="h-6" />;
  const failed = total("failed");
  return (
    <section aria-label="Cifras de este mes" className={FIGURE_ROW}>
      <FigureCard label="Enviados este mes" spoken={`A ${plural(month.reached, "profesional", "profesionales")}`} value={formatCount(total("sent"))} chip={<FigureChip>a {month.reached}</FigureChip>}>
        {line("sent")}
      </FigureCard>
      <FigureCard label="No se enviaron" value={formatCount(failed)} chip={failed > 0 ? <FigureChip tone="warning">fallaron</FigureChip> : <FigureChip tone="good">bien</FigureChip>}>
        {line("failed")}
      </FigureCard>
      <FigureCard
        label="Respondieron"
        value={
          <>
            {month.replied}
            <span className="ml-1.5 text-sm font-medium tracking-normal text-muted-foreground">de {month.reached}</span>
          </>
        }
        chip={<FigureChip>{plural(total("received"), "mensaje", "mensajes")}</FigureChip>}
      >
        {line("received")}
      </FigureCard>
      {status && (
        <FigureCard
          label="Hoy"
          value={
            <>
              {status.sentToday}
              <span className="ml-1.5 text-sm font-medium tracking-normal text-muted-foreground">de {status.dailyLimit}</span>
            </>
          }
          chip={<FigureChip>{status.pending} en cola</FigureChip>}
          spoken="Frente al tope de cada día"
        >
          <ShareBar share={status.dailyLimit ? status.sentToday / status.dailyLimit : 0} className="my-2" />
        </FigureCard>
      )}
    </section>
  );
}
