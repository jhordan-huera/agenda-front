import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useMediaQuery } from "@/hooks/use-media-query";
import { capitalize, formatShortDate, plural } from "@/lib/format";
import type { ZonedNow } from "@/lib/time";
import type { Appointment } from "@/types";

interface PendingSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointments: Appointment[];
  now: ZonedNow;
  /** Los nombres de los pacientes de la cita ("Ana Torres y Carlos Pérez"). */
  clientName: (appointment: Appointment) => string;
  serviceName: (id: string) => string;
  onOpen: (appointment: Appointment) => void;
  onConfirm: (appointment: Appointment) => void;
  /** Las que se están confirmando. */
  confirmingIds: ReadonlySet<string>;
}

const TITLE = "Por confirmar";

/**
 * Las citas por confirmar (sobre todo las que llegan de la página de reservas), desde «Qué atender primero» (spec 083): todas, y se confirman aquí
 * mismo. Un diálogo en el computador; en el celular sube desde abajo.
 */
export function PendingSheet({ open, onOpenChange, appointments, now, clientName, serviceName, onOpen, onConfirm, confirmingIds }: PendingSheetProps) {
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const description = appointments.length ? `${plural(appointments.length, "cita espera que la confirmes", "citas esperan que las confirmes")}.` : "No tienes citas por confirmar.";
  const list = (
    <ul className="divide-y">
      {appointments.map((appointment) => (
        <li key={appointment.id} className="flex items-center gap-3 py-3">
          <button
            type="button"
            onClick={() => {
              onOpenChange(false);
              onOpen(appointment);
            }}
            className="-mx-1 min-w-0 flex-1 rounded-md px-1 py-0.5 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="block text-sm font-bold text-ink tabular-nums">
              {appointment.date === now.date ? "Hoy" : capitalize(formatShortDate(appointment.date))}, {appointment.startTime}
            </span>
            <span className="block font-semibold wrap-anywhere">{clientName(appointment)}</span>
            <span className="block text-sm text-muted-foreground">
              {serviceName(appointment.serviceId)}
              {appointment.source === "booking_page" && ", reserva online"}
            </span>
          </button>
          <Button size="sm" variant="outline" disabled={confirmingIds.has(appointment.id)} onClick={() => onConfirm(appointment)}>
            Confirmar
          </Button>
        </li>
      ))}
    </ul>
  );

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[min(46rem,calc(100dvh-2rem))] gap-3 overflow-y-auto p-5 sm:max-w-lg">
          <DialogHeader className="pr-8">
            <DialogTitle className="text-lg font-semibold">{TITLE}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          {list}
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[92dvh] gap-0 overflow-y-auto rounded-t-2xl p-0">
        <SheetHeader className="border-b pr-12">
          <SheetTitle className="text-base font-semibold">{TITLE}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-4">{list}</div>
      </SheetContent>
    </Sheet>
  );
}
