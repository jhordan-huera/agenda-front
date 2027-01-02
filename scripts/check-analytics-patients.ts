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
const { pulseLine, pulseShares, pulseTotal } = await import("../src/features/admin/analytics/patients/pulse-view.ts");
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
  days: [
    ["2026-11-29", 3, completed - 1, revenue, 2],
    ["2026-12-01", 1, 1, 0, 3],
  ],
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

console.log("El Pulso");
const range = { from: "2026-11-28", to: "2026-12-01" };
const revenueLine = pulseLine([A, B, E], "revenue", range, "all", "USD");
ok(same(revenueLine, [{ day: "2026-11-28", value: 0, added: 0 }, { day: "2026-11-29", value: 300.3, added: 300.3 }, { day: "2026-11-30", value: 300.3, added: 0 }]), "lo ganado se acumula, sin la otra moneda", revenueLine);
const registeredLine = pulseLine([A], "registered", range, "all", "USD");
ok(same(registeredLine.map((point) => point.value), [6, 9, 10]), "los registrados empiezan con los que ya había y terminan en el total, con los de hoy en el último día", registeredLine);
for (const metric of ["revenue", "registered", "completed", "online"] as const) {
  ok(pulseLine([A, B, E], metric, range, "all", "USD").at(-1)!.value === pulseTotal([A, B, E], metric, "all", "USD"), `la línea termina en su cifra (${metric})`);
}
ok(pulseLine([A], "revenue", { from: "2027-01-01", to: "2027-01-01" }, "2027-01", "USD").length === 0, "el día 1 de un mes todavía no hay línea");
ok(pulseTotal([A, { ...B, registered: 99 }], "registered", "2026-11", "USD") === 20, "en un mes, los registrados que había entonces");
const shares = pulseShares([A, B, E], "revenue", "all", "USD");
ok(same(shares.map((item) => item.id), ["B", "A"]) && Math.abs(shares.reduce((sum, item) => sum + item.share, 0) - 1) < 1e-9, "cuánto pone cada negocio, de más a menos", shares);
const crowd = pulseShares(Array.from({ length: 9 }, (_, index) => business(`N${index}`, "USD", 10, 1)), "revenue", "all", "USD");
ok(crowd.length === 6 && crowd.at(-1)!.id === null && crowd.at(-1)!.value === 40, "los que no caben van en «Otros»", crowd);

console.log("El Excel");
const sheets = patientsSheets([A, B], two);
ok(same(sheets.map((sheet) => sheet.sheet), ["Negocios", "Meses", "Servicios"]), "tres hojas");
ok(sheets.every((sheet) => sheet.data.every((row) => row!.length === sheet.columns.length)), "cada fila con todas sus columnas");

console.log(failures === 0 ? "\n«Pacientes e ingresos» está bien" : `\n${failures} comprobación(es) fallaron`);
process.exit(failures === 0 ? 0 : 1);
