/**
 * El chat del WhatsApp del equipo (spec 074): `npm run check:whatsapp-chat`.
 *
 * chat-text.ts: las negritas y cursivas de WhatsApp, los enlaces enteros (con sus «_»), el nombre de cada mensaje, por qué
 * no salió y la línea de la lista. Sale con código 1 si algo falla.
 */
import type { WhatsAppTeamMessage } from "../src/types/index.ts";
import { messageLabel, missingText, previewText, reasonText, textParts } from "../src/features/admin/whatsapp-chat/chat-text.ts";

let failures = 0;
const ok = (condition: unknown, label: string, extra?: unknown) => {
  if (condition) console.log("  ✓", label);
  else {
    failures++;
    console.log("  ✗", label, extra === undefined ? "" : JSON.stringify(extra).slice(0, 400));
  }
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const message = (over: Partial<WhatsAppTeamMessage>): WhatsAppTeamMessage => ({
  id: "1",
  direction: "out",
  kind: "notice",
  notice: "new_booking",
  text: null,
  status: "sent",
  reason: null,
  at: "2026-12-23T15:00:00.000Z",
  ...over,
});

const URL = "https://ejemplo.com/dashboard/calendar?date=2026-12-24&appointment=a_1_b";
const TEXT = `⏰ *En 1 hora* · Consultorio Demo\n*Camila R.* · Consulta\nHoy, 15:00 a 16:00\n⏳ _Por confirmar_\n${URL}`;

console.log("El texto de WhatsApp");
const parts = textParts(TEXT);
ok(same(parts.filter((part) => part.type === "bold").map((part) => part.text), ["En 1 hora", "Camila R."]), "las negritas", parts);
ok(same(parts.filter((part) => part.type === "italic").map((part) => part.text), ["Por confirmar"]), "las cursivas", parts);
ok(same(parts.filter((part) => part.type === "url").map((part) => part.text), [URL]), "el enlace, entero y sin cursivas adentro", parts);
ok(same(textParts("2 * 3 * 4 y *sin cerrar"), [{ type: "text", text: "2 * 3 * 4 y *sin cerrar" }]), "un asterisco suelto queda como está");
ok(same(textParts("<b>hola</b>"), [{ type: "text", text: "<b>hola</b>" }]), "lo que parece HTML es sólo texto");
ok(parts.map((part) => part.text).join("") === TEXT.replace(/[*]/g, "").replace("_Por confirmar_", "Por confirmar"), "no se pierde nada del texto");

console.log("La lista y los que no salieron");
ok(previewText(null) === "Sin mensajes todavía", "sin mensajes");
ok(previewText(message({ text: TEXT })) === "⏰ En 1 hora · Consultorio Demo Camila R. · Consulta Hoy, 15:00 a 16:00 ⏳ Por confirmar", "una línea, sin marcas ni enlace", previewText(message({ text: TEXT })));
ok(previewText(message({})) === "Nueva reserva online", "uno de antes de guardar los textos dice qué aviso era");
ok(previewText(message({ status: "failed", reason: "sin_whatsapp" })) === "No enviado: ese número no tiene WhatsApp", "el que falló, con su motivo");
ok(reasonText("algo_nuevo") === "la cita cambió antes de enviarlo" && reasonText("baja") === "pidió BAJA", "un motivo desconocido tiene su frase");
ok(messageLabel({ kind: "agenda", notice: null }) === "Agenda del día" && messageLabel({ kind: "notice", notice: "x" }) === "Aviso de la agenda", "el nombre de cada mensaje");
ok(missingText(message({ kind: "received", direction: "in", notice: "media", status: "received" })).includes("No se guarda"), "un archivo recibido dice que no se guarda");

console.log(failures ? `\n${failures} comprobación(es) fallaron` : "\nTodo bien");
process.exitCode = failures ? 1 : 0;
