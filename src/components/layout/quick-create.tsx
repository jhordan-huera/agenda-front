import { useEffect } from "react";
import type { AppointmentDefaults } from "@/features/appointments/appointment-form-dialog";
import { useAppointmentDialogs } from "@/features/appointments/use-appointment-dialogs";

/** La cita nueva del botón «+» (spec 083). Se descarga al primer toque; cada `request` distinto la abre otra vez. */
export default function QuickCreate({ request }: { request: { id: number; defaults: AppointmentDefaults } }) {
  const { openCreate, dialogs } = useAppointmentDialogs();
  useEffect(() => {
    openCreate(request.defaults);
    // Sólo al pedirla: `openCreate` cambia en cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request]);
  return dialogs;
}
