import { CalendarPlus } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { capitalize, formatLongDate } from "@/lib/format";
import type { ZonedNow } from "@/lib/time";
import type { Appointment } from "@/types";

interface NextVisitCardProps {
  appointment: Appointment | undefined;
  serviceName: string;
  /** Con varias agendas, con quién. */
  professionalName?: string;
  now: ZonedNow;
  onOpen: (appointment: Appointment) => void;
  onCreate: () => void;
}

/** Lo primero de la ficha de un cliente (spec 083): cuándo vuelve. Sin cita por delante, el botón para agendarla. */
export function NextVisitCard({ appointment, serviceName, professionalName, now, onOpen, onCreate }: NextVisitCardProps) {
  if (!appointment) {
    return (
      <section aria-labelledby="next-visit" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-xl border bg-card p-4">
        <div className="min-w-0">
          <h2 id="next-visit" className="font-semibold">
            Sin próxima cita
          </h2>
          <p className="text-sm text-muted-foreground">Agéndala ahora para que no se quede sin seguimiento.</p>
        </div>
        <Button variant="outline" onClick={onCreate}>
          <CalendarPlus /> Agendar
        </Button>
      </section>
    );
  }
  return (
    <section
      aria-labelledby="next-visit"
      className="flex items-center justify-between gap-4 rounded-xl bg-[linear-gradient(135deg,var(--hero),color-mix(in_oklch,var(--hero)_40%,var(--hero-end)))] p-4 text-hero-foreground"
    >
      <div className="min-w-0">
        <h2 id="next-visit" className="text-sm font-medium text-hero-foreground/85">
          Próxima cita
        </h2>
        <p className="mt-0.5 text-lg leading-tight font-bold tabular-nums sm:text-xl">
          {appointment.date === now.date ? "Hoy" : capitalize(formatLongDate(appointment.date))}, {appointment.startTime}
        </p>
        <p className="mt-0.5 text-sm text-hero-foreground/85">
          {serviceName}
          {professionalName && `, ${professionalName}`}
        </p>
      </div>
      <Button size="lg" className="bg-hero-foreground text-hero hover:bg-hero-foreground/90" onClick={() => onOpen(appointment)}>
        Ver
      </Button>
    </section>
  );
}
