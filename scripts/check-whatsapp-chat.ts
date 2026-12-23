/**
 * El chat del WhatsApp del equipo (spec 074): `npm run check:whatsapp-chat`.
 *
 * chat-text.ts: las negritas y cursivas de WhatsApp, los enlaces enteros (con sus «_»), el nombre de cada mensaje, por qué
 * no salió y la línea de la lista. whatsapp-colors.css: cada texto sobre su fondo, a 4,5:1 en claro y en oscuro. Sale con código 1 si algo falla.
 */
import { readFileSync } from "node:fs";
import type { WhatsAppTeamMessage } from "../src/types/index.ts";
import { messageLabel, missingText, previewText, reasonText, textParts } from "../src/features/admin/whatsapp-chat/chat-text.ts";
import { contrastRatio } from "../src/lib/brand-theme.ts";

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
  buttons: null,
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
ok(
  messageLabel({ kind: "closing", notice: "header" }) === "Cierre del día" &&
    messageLabel({ kind: "closing", notice: "appointment" }) === "Cierre del día: ¿asistió?" &&
    messageLabel({ kind: "reply", notice: "closing" }) === "Respuesta del cierre del día" &&
    messageLabel({ kind: "reply", notice: "baja" }) === "Respuesta automática",
  "el cierre del día, sus citas y su respuesta (spec 077)",
);
ok(missingText(message({ kind: "received", direction: "in", notice: "media", status: "received" })).includes("No se guarda"), "un archivo recibido dice que no se guarda");

console.log("Los colores de WhatsApp");
const css = readFileSync(new globalThis.URL("../src/features/admin/whatsapp-chat/whatsapp-colors.css", import.meta.url), "utf8");
const blocks = [...css.matchAll(/\.whatsapp-chat \{([^}]*)\}/g)].map((block) => Object.fromEntries([...block[1].matchAll(/--([\w-]+): (#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]])));
ok(blocks.length === 2 && same(Object.keys(blocks[0]).sort(), Object.keys(blocks[1]).sort()), "los mismos colores en claro y en oscuro");
const PAIRS: [string, string[]][] = [
  ["foreground", ["chat-in", "chat-out", "chat-bar", "card", "muted", "field"]],
  ["muted-foreground", ["chat-in", "chat-out", "chat-bar", "card", "muted", "field"]],
  ["primary", ["chat-in", "chat-out"]],
  ["destructive", ["chat-out", "card", "muted"]],
  ["accent-foreground", ["accent"]],
];
blocks.forEach((colors, i) => {
  const low = PAIRS.flatMap(([text, backs]) => backs.map((back) => ({ text, back, ratio: Number(contrastRatio(colors[text], colors[back]).toFixed(2)) }))).filter((pair) => !(pair.ratio >= 4.5));
  ok(low.length === 0, `${i ? "oscuro" : "claro"}: cada texto se lee sobre su fondo`, low);
});

console.log(failures ? `\n${failures} comprobación(es) fallaron` : "\nTodo bien");
process.exitCode = failures ? 1 : 0;
