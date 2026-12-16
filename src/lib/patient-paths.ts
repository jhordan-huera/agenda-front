/**
 * Las páginas de los pacientes: reservas, pago, su cita, su lista de espera, la encuesta, el recordatorio y «Mi
 * tarjeta». No usan la cuenta del equipo (no se pide la sesión) y siempre siguen el modo claro u oscuro de su aparato.
 * public/theme-boot.js repite esta lista: si cambia aquí, cambia allí.
 */
const PATIENT_PATH = /^\/(?:(?:book|pago|cita|lista-de-espera|encuesta|recordatorio)\/|mi-tarjeta(?:\/|$))/;

export const isPatientPath = (pathname: string) => PATIENT_PATH.test(pathname);
