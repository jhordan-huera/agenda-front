/**
 * «Pacientes e ingresos» de la analítica (spec 084): `npm run check:analytics-patients`. La suma de varios negocios, con otra moneda aparte;
 * los promedios sin citas; los servicios repetidos y «Otros»; los pasos del embudo; el mapa de días y horas, y el Excel.
 *
 * Node ejecuta los .ts directamente; el gancho de abajo resuelve el alias `@/` y los imports sin extensión de src/. Sale con código 1 si algo
 * falla.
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

const { averageOf, demandMap, funnelSteps, rankBusinesses, share, summarize, topServices } = await import("../src/features/admin/analytics/patients/patients-view.ts");
const { patientsSheets } = await import("../src/features/admin/analytics/patients/patients-export.ts");
type Business = Parameters<typeof summarize>[0][number];

let failures = 0;
const ok = (cond: unknown, label: string, extra?: unknown) => {
  if (cond) console.log("  ✓", label);
  else {
    failures++;
    console.log("  ✗", label, extra === undefined ? "" : JSON.stringify(extra).slice(0, 600));
  }
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const business = (id: string, currency: string, revenue: number, completed: number, fields: Partial<Business> = {}): Business => ({
  id,
  name: id,
  currency,
  registered: 10,
  upcoming: 1,
  months: [{ month: "2026-11", registered: 4, totalRegistered: 10, firstTime: 2, returning: 1, completed, revenue }],
  figures: {
    registered: 4,
    attended: 6,
    returned: 3,
    visits: [3, 1, 1, 1],
    booked: 12,
    online: 5,
    completed,
    noShow: 1,
    cancelled: 2,
    revenue,
    services: [{ name: id === "A" ? "TERAPIA" : " Terapia", completed, revenue }],
    demand: [{ day: 1, hour: id === "A" ? 9 : 11, appointments: completed }],
  },
  ...fields,
});
const A = business("A", "USD", 100.1, 4);
const B = business("B", "USD", 200.2, 1);
const E = business("E", "EUR", 999, 9);

console.log("La suma");
const two = summarize([A, B]);
ok(two.totalRegistered === 20 && two.attended === 12 && two.returned === 6 && two.upcoming === 2, "los pacientes de cada negocio se suman", two);
ok(two.revenue === 300.3 && two.average === 60.06, "lo ganado y el promedio, sin restos de decimales", [two.revenue, two.average]);
ok(same(two.months, [{ month: "2026-11", registered: 8, totalRegistered: 20, firstTime: 4, returning: 2, completed: 5, revenue: 300.3 }]), "cada mes, sumado", two.months);
ok(same(two.services, [{ name: "TERAPIA", completed: 5, revenue: 300.3 }]), "el mismo servicio, escrito distinto, es uno", two.services);
const mixed = summarize([E, A, B]);
ok(mixed.currency === "USD" && mixed.otherCurrency === 1 && mixed.revenue === 300.3 && mixed.average === 60.06, "otra moneda no entra en los ingresos ni en el promedio", mixed);
ok(mixed.totalRegistered === 30 && mixed.completed === 14, "pero sus pacientes y sus citas sí cuentan", mixed);
ok(summarize([E]).currency === "EUR" && summarize([E]).revenue === 999, "sola, en su moneda");
const empty = summarize([business("V", "USD", 0, 0, { figures: null, months: [] })]);
ok(empty.average === null && empty.revenue === 0 && same(empty.visits, [0, 0, 0, 0]), "sin cifras: cero, y el promedio vacío", empty);
ok(averageOf({ revenue: 0, completed: 0 }) === null && share(0, 0) === null, "nada se divide para cero");

console.log("Las gráficas");
ok(same(funnelSteps(two, true).map((step) => step.value), [20, 12, 6, 4]), "el embudo, desde los registrados");
ok(funnelSteps(two, false)[0].label === "Atendidos", "en un periodo, desde los atendidos");
const many = Array.from({ length: 9 }, (_, index) => ({ name: `S${index}`, completed: 1, revenue: 90 - index * 10 }));
ok(same(topServices(many).at(-1), { name: "Otros", completed: 3, revenue: 60 }) && topServices(many).length === 7, "los servicios de más van en «Otros»", topServices(many));
ok(topServices(many.slice(0, 7)).length === 7 && topServices(many.slice(0, 7)).at(-1)?.name === "S6", "uno solo de más conserva su nombre");
const map = demandMap(two.demand);
ok(same(map.hours, [9, 10, 11]) && map.max === 4 && map.days[0] === 1, "el mapa, de lunes a domingo y sin huecos en las horas", map.hours);
ok(demandMap([]).hours.length === 0 && demandMap([]).max === 0, "el mapa vacío");
ok(same(rankBusinesses([A, E, B]).map((item) => item.id), ["E", "B", "A"]), "los negocios, de más a menos ganado");

console.log("El Excel");
const sheets = patientsSheets([A, B], two);
ok(same(sheets.map((sheet) => sheet.sheet), ["Negocios", "Meses", "Servicios"]), "tres hojas");
ok(sheets.every((sheet) => sheet.data.every((row) => row!.length === sheet.columns.length)), "cada fila con todas sus columnas");

console.log(failures === 0 ? "\n«Pacientes e ingresos» está bien" : `\n${failures} comprobación(es) fallaron`);
process.exit(failures === 0 ? 0 : 1);
