import type { WhatsAppTeamMessage } from "@/types";

/** Los textos del chat del WhatsApp del equipo (spec 074), sin React: los comprueba `npm run check:whatsapp-chat`. */

export interface TextPart {
  type: "text" | "bold" | "italic" | "url";
  text: string;
}

const URL_PATTERN = /https?:\/\/\S+/g;
/** *negrita* y _cursiva_ de WhatsApp: pegadas a su texto y en la misma línea. */
const MARK_PATTERN = /\*(\S(?:[^*\n]*\S)?)\*|_(\S(?:[^_\n]*\S)?)_/g;

function markedParts(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let from = 0;
  for (const match of text.matchAll(MARK_PATTERN)) {
    if (match.index > from) parts.push({ type: "text", text: text.slice(from, match.index) });
    parts.push(match[1] !== undefined ? { type: "bold", text: match[1] } : { type: "italic", text: match[2] });
    from = match.index + match[0].length;
  }
  if (from < text.length) parts.push({ type: "text", text: text.slice(from) });
  return parts;
}

/** El texto de WhatsApp en partes. Los enlaces van aparte y enteros: sus «_» no son cursivas. */
export function textParts(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let from = 0;
  for (const match of text.matchAll(URL_PATTERN)) {
    parts.push(...markedParts(text.slice(from, match.index)), { type: "url", text: match[0] });
    from = match.index + match[0].length;
  }
  return [...parts, ...markedParts(text.slice(from))];
}

const NOTICE_LABELS: Record<string, string> = {
  new_booking: "Nueva reserva online",
  new_appointment: "Nueva cita",
  new_series: "Citas nuevas",
  rescheduled: "Cita movida",
  moved_away: "Cita pasada a otra agenda",
  cancelled: "Cita cancelada",
  series_cancelled: "Citas canceladas",
  patient_confirmed: "El paciente confirmó",
  receipt: "Comprobante de pago",
};

/** Qué mensaje es, en pocas palabras. */
export function messageLabel({ kind, notice }: Pick<WhatsAppTeamMessage, "kind" | "notice">): string {
  if (kind === "agenda") return "Agenda del día";
  if (kind === "reminder") return "Recordatorio de 1 hora antes";
  if (kind === "closing") return notice === "header" ? "Cierre del día" : "Cierre del día: ¿asistió?";
  if (kind === "reply") return notice === "closing" ? "Respuesta del cierre del día" : "Respuesta automática";
  if (kind === "received") return notice === "media" ? "Envió un archivo" : "Mensaje";
  return NOTICE_LABELS[notice ?? ""] ?? "Aviso de la agenda";
}

/** Por qué no salió. */
const REASONS: Record<string, string> = {
  sin_whatsapp: "ese número no tiene WhatsApp",
  sin_numero: "no hay un número a dónde enviarlo",
  baja: "pidió BAJA",
  restringido: "WhatsApp restringió el número del chip",
  viejo: "llevaba más de un día en cola",
  tarde: "ya había pasado la hora de la agenda",
  sin_citas: "ya no tenía citas ese día",
  negocio_apagado: "el negocio tiene los avisos apagados",
  movida: "la cita se movió antes",
  cerrada: "la cita ya no estaba pendiente",
  empezo: "la cita ya había empezado",
  cancelada: "la cita se canceló antes",
  otra_agenda: "la cita pasó a otra agenda",
  volvio_a_su_agenda: "la cita volvió a su agenda",
  ya_no_cancelada: "la cita dejó de estar cancelada",
  error: "falló el envío tres veces",
};

export const reasonText = (reason: string | null): string => REASONS[reason ?? ""] ?? "la cita cambió antes de enviarlo";

/** Lo que dice la burbuja cuando no hay texto. */
export function missingText(message: WhatsAppTeamMessage): string {
  if (message.kind === "received") return "Envió una foto, un audio u otro archivo. No se guarda.";
  if (message.status === "pending") return "La cita cambió: puede que ya no salga.";
  return "Se envió antes de esta pantalla: su texto no se guardó.";
}

/** El último mensaje en la lista: una línea, sin marcas ni enlaces. */
export function previewText(message: WhatsAppTeamMessage | null): string {
  if (!message) return "Sin mensajes todavía";
  if (message.status === "skipped") return `${messageLabel(message)}: no se envió`;
  if (message.status === "failed") return `No enviado: ${reasonText(message.reason)}`;
  if (!message.text) return messageLabel(message);
  const text = textParts(message.text)
    .filter((part) => part.type !== "url")
    .map((part) => part.text)
    .join("");
  return text.replace(/\s+/g, " ").trim();
}
