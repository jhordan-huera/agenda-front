import type { Client } from "@/types";
import type { ClientSummary } from "./client-summary";

/** En qué orden salen los clientes (spec 083). Sin React, para comprobarlo con `npm run check:panel`. */
export type ClientOrder = "next" | "name" | "pending";

export const CLIENT_ORDERS: { value: ClientOrder; label: string }[] = [
  { value: "next", label: "Próxima cita" },
  { value: "name", label: "Nombre" },
  { value: "pending", label: "Por cobrar" },
];

const NONE = "9999";

/** Por próxima cita: primero quien viene antes; después, quien no tiene, por nombre. Por lo que deben: del que más al que menos. */
export function sortClients<T extends Pick<Client, "id" | "name">>(clients: T[], summaryOf: (id: string) => Pick<ClientSummary, "nextAppointment" | "pendingAmount">, order: ClientOrder): T[] {
  const byName = (a: T, b: T) => a.name.localeCompare(b.name, "es");
  const next = (client: T) => {
    const appointment = summaryOf(client.id).nextAppointment;
    return appointment ? `${appointment.date} ${appointment.startTime}` : NONE;
  };
  return [...clients].sort((a, b) => {
    if (order === "next") return next(a).localeCompare(next(b)) || byName(a, b);
    if (order === "pending") return summaryOf(b.id).pendingAmount - summaryOf(a.id).pendingAmount || byName(a, b);
    return byName(a, b);
  });
}
