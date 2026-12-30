import type { AppointmentDefaults } from "@/features/appointments/appointment-form-dialog";
import type { ISODate } from "@/types";

const CLIENT_PATH = /^\/dashboard\/clients\/([0-9a-f-]{36})$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Con qué empieza la cita que se crea con «+» (spec 083), según la pantalla: en la Agenda, el día y el profesional que se están viendo (en la
 * semana o el mes no hay un día elegido); en la ficha de un cliente, ese cliente. Un día que ya pasó no se propone.
 */
export function quickCreateDefaults(pathname: string, search: string, today: ISODate): AppointmentDefaults {
  const client = pathname.match(CLIENT_PATH)?.[1];
  if (client) return { clientId: client };
  if (pathname !== "/dashboard/calendar") return {};
  const params = new URLSearchParams(search);
  const date = params.get("date") ?? "";
  const view = params.get("view") ?? "day";
  return {
    ...(view === "day" && DATE.test(date) && date >= today && { date }),
    ...(params.get("agenda") && { professionalId: params.get("agenda")! }),
  };
}
