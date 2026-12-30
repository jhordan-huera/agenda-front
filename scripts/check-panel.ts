/**
 * El panel de los profesionales (spec 083): `npm run check:panel`.
 *
 * - sortClients: por próxima cita (quien no tiene, al final), por nombre y por lo que deben.
 * - summarizeDay: las horas de un día en orden, y ninguna si está cerrado.
 * - serviceFacts y serviceNotes: sólo se avisa lo que no es normal.
 * - quickCreateDefaults: con qué empieza la cita de «+» en cada pantalla.
 * - Las listas del negocio empiezan en tarjetas y las de /admin, en lista.
 */
import { existsSync, readFileSync } from "node:fs";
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

const { sortClients } = await import("../src/features/clients/client-order.ts");
const { summarizeDay } = await import("../src/features/schedule/schedule-summary.ts");
const { serviceFacts, serviceNotes, servicePrice } = await import("../src/features/services/service-facts.ts");
const { quickCreateDefaults } = await import("../src/components/layout/quick-create-defaults.ts");
type Service = import("../src/types/index.ts").Service;
type ClientSummary = import("../src/features/clients/client-summary.ts").ClientSummary;

let failures = 0;
const same = (actual: unknown, expected: unknown, label: string) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) console.log("  ✓", label);
  else {
    failures++;
    console.error("  ✗", label, "→", JSON.stringify(actual));
  }
};

console.log("El orden de los clientes");
const clients = [
  { id: "a", name: "Álvaro" },
  { id: "b", name: "Beatriz" },
  { id: "c", name: "Carla" },
  { id: "d", name: "Ana" },
];
const summary = (pendingAmount: number, date?: string, startTime?: string) =>
  ({ pendingAmount, nextAppointment: date ? { date, startTime } : undefined }) as unknown as Pick<ClientSummary, "nextAppointment" | "pendingAmount">;
const summaries: Record<string, ReturnType<typeof summary>> = {
  a: summary(0),
  b: summary(20, "2030-01-02", "09:00"),
  c: summary(80, "2030-01-02", "08:30"),
  d: summary(0),
};
const ids = (order: "next" | "name" | "pending") => sortClients(clients, (id) => summaries[id], order).map(({ id }) => id);
same(ids("next"), ["c", "b", "a", "d"], "por próxima cita; sin cita, al final y por nombre");
same(ids("name"), ["a", "d", "b", "c"], "por nombre, con las tildes en su sitio");
same(ids("pending"), ["c", "b", "a", "d"], "por lo que deben, del que más al que menos");
same(clients.map(({ id }) => id), ["a", "b", "c", "d"], "sin cambiar la lista original");

console.log("Las horas de un día");
const split = { dayOfWeek: 1 as const, isActive: true, intervals: [{ start: "14:00", end: "18:00" }, { start: "08:00", end: "13:00" }] };
same(summarizeDay(split), ["08:00 a 13:00", "14:00 a 18:00"], "en orden");
same(summarizeDay({ ...split, isActive: false }), [], "cerrado, ninguna");

console.log("Los servicios");
const service = { name: "Consulta", durationMinutes: 30, price: 20, showPrice: true, isActive: true, modes: ["business"], homeVisitFee: 0 } as unknown as Service;
same(serviceFacts(service, 1).startsWith("30 min, "), true, "dura y dónde");
same(serviceFacts(service, 1).includes("ndividual"), false, "que es individual no se dice");
same(serviceFacts(service, 2).endsWith("en pareja"), true, "en pareja, sí");
same(serviceNotes(service, true), [], "uno normal no lleva avisos");
same(serviceNotes({ ...service, isActive: false }, false).length, 1, "inactivo: un solo aviso");
same(serviceNotes({ ...service, showPrice: false }, true), ["Tu página no muestra el precio"], "sin precio en la página");
same(servicePrice({ ...service, price: 0 }), "Gratis", "a cero, «Gratis»");

console.log("La cita de «+»");
const client = "11111111-1111-4111-8111-111111111111";
same(quickCreateDefaults("/dashboard", "", "2030-01-05"), {}, "en Inicio, vacía");
same(quickCreateDefaults(`/dashboard/clients/${client}`, "", "2030-01-05"), { clientId: client }, "en una ficha, con ese cliente");
same(quickCreateDefaults("/dashboard/calendar", "?view=day&date=2030-01-08&agenda=x", "2030-01-05"), { date: "2030-01-08", professionalId: "x" }, "en la Agenda, el día y el profesional");
same(quickCreateDefaults("/dashboard/calendar", "?view=day&date=2030-01-01", "2030-01-05"), {}, "un día que ya pasó, no");
same(quickCreateDefaults("/dashboard/calendar", "?view=month&date=2030-01-08", "2030-01-05"), {}, "en el mes no hay un día elegido");

console.log("La vista de cada lista");
const views = readFileSync(path.join(SRC, "hooks/use-view-preference.ts"), "utf8");
const initial = (screen: string) => views.match(new RegExp(`${screen}: \\{[^}]*initial: "(\\w+)"`))?.[1];
same(["clientes", "servicios", "profesionales"].map(initial), ["tarjetas", "tarjetas", "tarjetas"], "las del negocio, en tarjetas");
same(["negocios", "usuarios"].map(initial), ["lista", "lista"], "las de /admin, en lista");

console.log(failures ? `\n${failures} fallos` : "\nTodo bien.");
process.exitCode = failures ? 1 : 0;
