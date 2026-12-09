/**
 * El motivo de la cancelación (spec 058): `npm run check:cancel-reasons`.
 *
 * - teamCancelSchema: el motivo del equipo es obligatorio y de su lista; la nota es opcional, de hasta 300
 *   caracteres, recortada y sin caracteres de control (una de sólo espacios queda en null).
 * - patientCancelSchema: el motivo del paciente es opcional, pero si viene es de su lista.
 * - El formulario de la cita, «Cancelar esta y las siguientes» y la corrección de una completada a Cancelada.
 * - cancelReasonLabel: el texto de cada motivo según quién canceló.
 * - citas.xlsx: las dos columnas nuevas, vacías si la cita no está cancelada.
 *
 * Node ejecuta los .ts directamente; el gancho de abajo resuelve el alias `@/` y los imports sin
 * extensión de src/ como lo hace Vite. Sale con código 1 si algo falla.
 */
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SRC = path.resolve(import.meta.dirname, "../src");
registerHooks({
  resolve(specifier, context, nextResolve) {
    const parent = context.parentURL?.startsWith("file:") ? fileURLToPath(context.parentURL) : "";
    const base = specifier.startsWith("@/")
      ? path.join(SRC, specifier.slice(2))
      : specifier.startsWith(".") && parent.startsWith(SRC) && !/\.[cm]?[jt]sx?$/.test(specifier)
        ? path.resolve(path.dirname(parent), specifier)
        : null;
    if (!base) return nextResolve(specifier, context);
    const found = [`${base}.ts`, path.join(base, "index.ts")].find((candidate) => existsSync(candidate));
    if (!found) throw new Error(`${specifier} (desde ${path.relative(SRC, parent)}): no es un .ts de src/.`);
    return nextResolve(pathToFileURL(found).href, context);
  },
});

const {
  CANCEL_NOTE_MAX,
  PATIENT_CANCEL_REASONS,
  PATIENT_CANCEL_REASON_LABELS,
  TEAM_CANCEL_REASONS,
  TEAM_CANCEL_REASON_LABELS,
  TEAM_CANCEL_REASON_MESSAGE,
  cancelReasonLabel,
} = await import("../src/lib/constants/appointment-status.ts");
const { appointmentCorrectionSchema, cancelFollowingSchema, patientCancelSchema, teamCancelSchema } = await import(
  "../src/lib/validations/appointment.ts"
);
const { APPOINTMENT_SHEET_HEADERS, appointmentRows } = await import("../src/features/data-export/sheets.ts");

let failures = 0;
const ok = (cond: unknown, label: string, extra?: unknown) => {
  if (cond) console.log("  ✓", label);
  else {
    failures++;
    console.log("  ✗", label, extra === undefined ? "" : JSON.stringify(extra).slice(0, 600));
  }
};
const firstError = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.success ? null : (result.error?.issues[0]?.message ?? null);

console.log("Las listas de motivos");
ok(TEAM_CANCEL_REASONS.length === 4 && TEAM_CANCEL_REASONS.at(-1) === "other", "cuatro del equipo, «Otro» al final", TEAM_CANCEL_REASONS);
ok(PATIENT_CANCEL_REASONS.length === 4 && PATIENT_CANCEL_REASONS.at(-1) === "other", "cuatro del paciente, «Otro» al final", PATIENT_CANCEL_REASONS);
ok(TEAM_CANCEL_REASONS.every((reason) => TEAM_CANCEL_REASON_LABELS[reason]), "cada motivo del equipo tiene su texto");
ok(PATIENT_CANCEL_REASONS.every((reason) => PATIENT_CANCEL_REASON_LABELS[reason]), "cada motivo del paciente tiene su texto");
ok(CANCEL_NOTE_MAX === 300, "la nota, hasta 300 caracteres");

console.log("\nteamCancelSchema: el equipo elige el motivo");
const noReason = teamCancelSchema.safeParse({ note: "algo" });
ok(firstError(noReason) === TEAM_CANCEL_REASON_MESSAGE, "sin motivo: pide elegirlo (y actualizar la página)", firstError(noReason));
ok(firstError(teamCancelSchema.safeParse(undefined)) === TEAM_CANCEL_REASON_MESSAGE, "sin nada (un panel viejo): el mismo mensaje", firstError(teamCancelSchema.safeParse(undefined)));
ok(firstError(teamCancelSchema.safeParse({ reason: "cannot_attend" })) === TEAM_CANCEL_REASON_MESSAGE, "un motivo del paciente no vale para el equipo");
ok(!teamCancelSchema.safeParse({ reason: "" }).success, "vacío, no");
for (const reason of TEAM_CANCEL_REASONS) {
  const parsed = teamCancelSchema.safeParse({ reason });
  ok(parsed.success && parsed.data.reason === reason && parsed.data.note === null, `«${TEAM_CANCEL_REASON_LABELS[reason]}», sin nota`, parsed);
}
const trimmed = teamCancelSchema.safeParse({ reason: "other", note: "  Se mudó\u0007 de ciudad  " });
ok(trimmed.success && trimmed.data.note === "Se mudó de ciudad", "la nota se recorta y pierde los caracteres de control", trimmed);
for (const empty of ["", "   ", null, undefined]) {
  const parsed = teamCancelSchema.safeParse({ reason: "rescheduled", note: empty });
  ok(parsed.success && parsed.data.note === null, `una nota ${JSON.stringify(empty) ?? "undefined"} queda en null`, parsed);
}
const longest = teamCancelSchema.safeParse({ reason: "other", note: "a".repeat(CANCEL_NOTE_MAX) });
ok(longest.success && longest.data.note?.length === CANCEL_NOTE_MAX, "una nota de 300 entra");
const tooLong = teamCancelSchema.safeParse({ reason: "other", note: "a".repeat(CANCEL_NOTE_MAX + 1) });
ok(firstError(tooLong) === "La nota puede tener hasta 300 caracteres", "una de 301, no", firstError(tooLong));
ok(!teamCancelSchema.safeParse({ reason: "other", note: 42 }).success, "una nota que no es texto, no");

console.log("\npatientCancelSchema: el paciente puede no decir el motivo");
for (const [label, input] of [
  ["sin campos", {}],
  ["con motivo null", { reason: null }],
  ["con motivo undefined", { reason: undefined }],
] as const) {
  const parsed = patientCancelSchema.safeParse(input);
  ok(parsed.success && parsed.data.reason === null && parsed.data.note === null, `${label}: cancela sin motivo`, parsed);
}
for (const reason of PATIENT_CANCEL_REASONS) {
  const parsed = patientCancelSchema.safeParse({ reason, note: " Gracias " });
  ok(parsed.success && parsed.data.reason === reason && parsed.data.note === "Gracias", `«${PATIENT_CANCEL_REASON_LABELS[reason]}», con nota`, parsed);
}
ok(firstError(patientCancelSchema.safeParse({ reason: "patient_notified" })) === "Elige un motivo de la lista", "un motivo del equipo no vale para el paciente");
ok(!patientCancelSchema.safeParse({ note: "a".repeat(CANCEL_NOTE_MAX + 1) }).success, "su nota también tiene el tope de 300");

console.log("\nCancelar esta y las siguientes, y la corrección");
ok(firstError(cancelFollowingSchema.safeParse({ notify: false })) === TEAM_CANCEL_REASON_MESSAGE, "la serie pide el motivo", firstError(cancelFollowingSchema.safeParse({ notify: false })));
const following = cancelFollowingSchema.safeParse({ notify: true, cancel: { reason: "professional_unavailable", note: "Vacaciones" } });
ok(following.success && following.data.cancel.reason === "professional_unavailable" && following.data.cancel.note === "Vacaciones", "con el motivo y la nota", following);
const correction = { reason: "Se registró como atendida por error", notify: false };
const toCancelled = appointmentCorrectionSchema.safeParse({ ...correction, status: "cancelled" });
ok(!toCancelled.success && toCancelled.error.issues[0]?.path.join(".") === "cancelReason", "de completada a Cancelada, sin motivo: el error va en el motivo", toCancelled.error?.issues);
ok(appointmentCorrectionSchema.safeParse({ ...correction, status: "cancelled", cancelReason: "patient_notified" }).success, "con el motivo, sí");
ok(appointmentCorrectionSchema.safeParse({ ...correction, status: "no_show" }).success, "a No asistió no lo pide");
ok(!appointmentCorrectionSchema.safeParse({ ...correction, status: "cancelled", cancelReason: "not_needed" }).success, "un motivo del paciente, no");

console.log("\ncancelReasonLabel");
ok(cancelReasonLabel(null) === null, "sin cancelación: null");
ok(cancelReasonLabel({ source: "patient", reason: null }) === null, "el paciente no dijo el motivo: null");
ok(cancelReasonLabel({ source: "team", reason: "patient_notified" }) === "El paciente avisó que no puede", "el del equipo, con su texto");
ok(cancelReasonLabel({ source: "patient", reason: "prefers_other_date" }) === "Prefiero otra fecha", "el del paciente, con el suyo");
ok(cancelReasonLabel({ source: "team", reason: "other" }) === "Otro" && cancelReasonLabel({ source: "patient", reason: "other" }) === "Otro", "«Otro» en las dos");
ok(cancelReasonLabel({ source: "team", reason: "cannot_attend" as never }) === null, "un motivo que no es de su lista: null");

console.log("\ncitas.xlsx");
const headers = APPOINTMENT_SHEET_HEADERS as readonly string[];
ok(headers.at(-2) === "Motivo de la cancelación" && headers.at(-1) === "Nota de la cancelación", "las dos columnas nuevas, al final", headers.slice(-3));
const base = {
  id: "a",
  date: "2026-12-01",
  startTime: "09:00",
  endTime: "09:30",
  clients: ["Paciente de prueba"],
  service: "Consulta",
  professional: "Profesional de prueba",
  modality: "in_person",
  homeAddress: "",
  price: 30,
  paid: false,
  notes: "",
} as const;
const rows = appointmentRows([
  { ...base, id: "b", date: "2026-12-02", status: "cancelled", cancelReason: "Se cambió a otra fecha", cancelNote: "Pasa al jueves" },
  { ...base, status: "confirmed", cancelReason: "", cancelNote: "" },
]);
const cells = (row: number) => (rows[row] as { value: unknown }[]).map((cell) => cell?.value);
ok(rows.length === 3 && cells(0).length === headers.length, "una fila por cita, con tantas celdas como columnas", rows.length);
ok(cells(1).at(-2) === "" && cells(1).at(-1) === "", "la confirmada, con las dos celdas vacías", cells(1).slice(-2));
ok(cells(2).at(-2) === "Se cambió a otra fecha" && cells(2).at(-1) === "Pasa al jueves", "la cancelada, con su motivo y su nota", cells(2).slice(-2));
const old = appointmentRows([{ ...base, status: "cancelled" } as never]);
ok((old[1] as { value: unknown }[]).slice(-2).every((cell) => cell.value === ""), "un backend anterior (sin los campos): celdas vacías");

if (failures) {
  console.error(`\n${failures} comprobación(es) fallaron`);
  process.exit(1);
}
console.log("\nTodo bien: los motivos del equipo y del paciente, la nota, la serie, la corrección, los textos y citas.xlsx.");
