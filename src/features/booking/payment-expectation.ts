import type { PublicProfessional, PublicService, ServiceMode } from "@/types";

/**
 * ¿La cita se pagará por transferencia? (spec 056). Sirve para mostrar el círculo «Pago» desde el inicio de la
 * reserva, así los círculos no cambian de número al confirmar. Decide la respuesta de la reserva: si trae los datos
 * del pago hay paso «Pago», aunque aquí saliera que no, y si no los trae, no lo hay.
 *
 * - Se cobra si el servicio tiene precio, o si tiene recargo a domicilio y la cita es a domicilio (con el lugar aún
 *   sin elegir, sólo si el servicio se hace sólo a domicilio). Con el precio oculto, la página sabe igual si se cobra
 *   (`hasPrice`, `hasHomeVisitFee`), sin el monto.
 * - Por transferencia, si alguna de las agendas posibles tiene cuentas: la elegida o, con «el primero disponible»,
 *   cualquiera de las que hacen el servicio.
 * - Una página guardada de antes de la spec 056 no trae los sí/no: cuenta como que no.
 */
export function expectsPayment(
  service: Pick<PublicService, "hasPrice" | "hasHomeVisitFee" | "modes">,
  agendas: readonly Pick<PublicProfessional, "acceptsTransfers">[],
  place: ServiceMode | null,
): boolean {
  const atHome = place === null ? service.modes.length === 1 && service.modes[0] === "home" : place === "home";
  const charged = service.hasPrice === true || (service.hasHomeVisitFee === true && atHome);
  return charged && agendas.some((agenda) => agenda.acceptsTransfers === true);
}
