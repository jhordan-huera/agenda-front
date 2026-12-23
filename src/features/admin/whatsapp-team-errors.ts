/** Por qué terminó mal lo último, en palabras. */
const ERRORS: Record<string, string> = {
  codigo_vencido: "El código venció sin escribirse en el celular. Pídelo otra vez.",
  sin_conexion: "WhatsApp no respondió en la última pasada. Se vuelve a intentar sola.",
  sesion_cerrada: "WhatsApp cerró la sesión (o se quitó desde «Dispositivos vinculados»). Vuelve a vincularlo; los avisos esperan.",
  no_termino: "La vinculación no terminó. Pídela otra vez.",
  bloqueado:
    "WhatsApp no deja entrar a esta cuenta. Abre WhatsApp en el celular del chip: ahí dice el motivo y se pide la revisión. Se vuelve a probar sola cada hora.",
  restringido:
    "WhatsApp rechazó un aviso: por ahora el chip no puede escribir a alguien nuevo. Pide a los profesionales que guarden el número y le escriban primero.",
  sin_conexion_larga: "Lleva más de 2 horas sin conectarse. Revisa el celular del chip: que tenga internet y que la cuenta no esté bloqueada.",
  error: "La última pasada falló. Se vuelve a intentar sola.",
};

export const teamErrorText = (error: string | null): string | null => (error ? (ERRORS[error] ?? ERRORS.error) : null);

/** Los que hay que resolver en el celular del chip: salen también sobre el chat (los demás se arreglan solos). */
const SERIOUS = new Set(["bloqueado", "restringido", "sin_conexion_larga"]);

export const seriousTeamError = (error: string | null): string | null => (error && SERIOUS.has(error) ? teamErrorText(error) : null);
