/**
 * La analítica por mes (spec 057): `npm run check:analytics-months`.
 *
 * - La dirección: `?dias=`, `?mes=`, las dos (gana el mes) y un mes mal escrito; y al cambiar de periodo se quita el otro.
 * - Los nombres de los meses y la frase de cada periodo: un mes cerrado, el mes en curso, un día solo, el día 31,
 *   febrero, el cambio de año y 30 días.
 * - salesPeriod en «Uso y valor».
 * - pieSlices: «Otros» con 3, 5, 6 y 8 partes, y sin las de cero.
 * - demandOf: un tipo, todos juntos, de lunes a domingo, las horas sin huecos y una foto de antes de la 057.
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

const { demandOf, isMonth, monthLabel, periodFromParams, periodKey, periodLabel, periodParams, pieSlices, salesPeriod, shortMonth } = await import(
  "../src/features/admin/analytics/analytics-period.ts"
);

let failures = 0;
const ok = (cond: unknown, label: string, extra?: unknown) => {
  if (cond) console.log("  ✓", label);
  else {
    failures++;
    console.log("  ✗", label, extra === undefined ? "" : JSON.stringify(extra).slice(0, 600));
  }
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const params = (query: string) => new URLSearchParams(query);

console.log("La dirección");
ok(same(periodFromParams(params("")), { days: 30 }), "sin nada, 30 días");
ok(same(periodFromParams(params("dias=90")), { days: 90 }) && same(periodFromParams(params("dias=45")), { days: 30 }), "?dias=90, y uno que no existe vuelve a 30");
ok(same(periodFromParams(params("mes=2026-11")), { month: "2026-11" }), "?mes=2026-11");
ok(same(periodFromParams(params("dias=90&mes=2026-11")), { month: "2026-11" }), "con las dos, gana el mes");
ok(["2026-13", "2026-1", "noviembre", "2026-00", ""].every((bad) => same(periodFromParams(params(`mes=${bad}`)), { days: 30 })), "un mes mal escrito: 30 días");
ok(isMonth("2026-01") && isMonth("2026-12") && !isMonth("2026-13") && !isMonth(null), "isMonth");
const toMonth = periodParams(params("pestana=uso&dias=90"), { month: "2026-11" });
ok(toMonth.get("mes") === "2026-11" && !toMonth.has("dias") && toMonth.get("pestana") === "uso", "al elegir un mes se quita ?dias= (la pestaña queda)", toMonth.toString());
const toDays = periodParams(params("pestana=uso&mes=2026-11"), { days: 30 });
ok(toDays.get("dias") === "30" && !toDays.has("mes") && toDays.get("pestana") === "uso", "y al volver a 30 días, ?mes=", toDays.toString());
ok(periodKey({ days: 90 }) === "90" && periodKey({ month: "2026-11" }) === "2026-11", "periodKey");

console.log("\nLos nombres de los meses");
ok(monthLabel("2026-11") === "Noviembre 2026" && monthLabel("2027-01") === "Enero 2027", "«Noviembre 2026»", monthLabel("2026-11"));
ok(shortMonth("2026-09") === "sep" && shortMonth("2027-01", true) === "ene 2027", "«sep» y «ene 2027»");

console.log("\nLa frase de cada periodo");
const info = (month: string, partial: boolean, previousFrom: string, previousTo: string) => ({
  month,
  partial,
  previousFrom,
  previousTo,
  incomplete: { bell: false, activity: false },
});
const closed = { from: "2026-11-01", to: "2026-12-01", periodDays: 30, month: info("2026-11", false, "2026-10-01", "2026-11-01") };
ok(periodLabel(closed) === "Noviembre 2026, frente a octubre", "un mes cerrado", periodLabel(closed));
const january = { from: "2027-01-01", to: "2027-02-01", periodDays: 31, month: info("2027-01", false, "2026-12-01", "2027-01-01") };
ok(periodLabel(january) === "Enero 2027, frente a diciembre de 2026", "enero, frente al diciembre del año anterior", periodLabel(january));
const running = { from: "2026-12-01", to: "2026-12-07", periodDays: 6, month: info("2026-12", true, "2026-11-01", "2026-11-07") };
ok(periodLabel(running) === "Del 1 al 6 de diciembre, frente al 1 al 6 de noviembre", "el mes en curso, frente a sus mismos días", periodLabel(running));
const oneDay = { from: "2026-12-01", to: "2026-12-02", periodDays: 1, month: info("2026-12", true, "2026-11-01", "2026-11-02") };
ok(periodLabel(oneDay) === "El 1 de diciembre, frente al 1 de noviembre", "un día solo (el 2 del mes)", periodLabel(oneDay));
const march31 = { from: "2026-03-01", to: "2026-03-31", periodDays: 30, month: info("2026-03", true, "2026-02-01", "2026-03-01") };
ok(periodLabel(march31) === "Del 1 al 30 de marzo, frente a febrero completo", "el 31 de marzo: frente a febrero completo", periodLabel(march31));
const january31 = { from: "2027-01-01", to: "2027-01-31", periodDays: 30, month: info("2027-01", true, "2026-12-01", "2026-12-31") };
ok(periodLabel(january31) === "Del 1 al 30 de enero, frente al 1 al 30 de diciembre de 2026", "el 31 de enero, con el cambio de año", periodLabel(january31));
const days30 = { from: "2026-11-07", to: "2026-12-07", periodDays: 30 };
ok(/^Del .+ al .+, frente a los 30 días anteriores$/.test(periodLabel(days30)), "30 días, como hoy", periodLabel(days30));

console.log("\nEl periodo en «Uso y valor»");
ok(salesPeriod(days30) === "en los últimos 30 días", "30 días");
ok(salesPeriod(closed) === "en noviembre de 2026", "un mes cerrado", salesPeriod(closed));
ok(salesPeriod(running) === "del 1 al 6 de diciembre" && salesPeriod(oneDay) === "el 1 de diciembre", "el mes en curso", [salesPeriod(running), salesPeriod(oneDay)]);

console.log("\nLas partes de un pastel");
const slices = (n: number) => Array.from({ length: n }, (_, index) => ({ key: `t${index}`, label: `Tipo ${index}`, value: (n - index) * 10 }));
ok(pieSlices(slices(3)).length === 3 && pieSlices(slices(5)).length === 5, "3 y 5 tipos: todos con su nombre");
ok(pieSlices(slices(6)).length === 6 && !pieSlices(slices(6)).some((slice) => slice.other), "6 tipos: los 6 (un «Otros» de uno no dice nada)");
const eight = pieSlices(slices(8));
ok(eight.length === 6 && eight[5].label === "Otros" && eight[5].value === 30 + 20 + 10 && eight[5].other === true, "8 tipos: los 5 mayores y «Otros» con los 3 restantes", eight);
ok(same(pieSlices([{ key: "a", label: "A", value: 0 }, { key: "b", label: "B", value: 4 }, { key: "c", label: "C", value: 9 }]).map((slice) => slice.key), ["c", "b"]), "sin las de cero, de mayor a menor");

console.log("\nLa demanda");
const categories = [
  { id: "dental", demand: { days: [{ day: 0, appointments: 2 }, { day: 1, appointments: 5 }], hours: [{ hour: 8, appointments: 4 }, { hour: 11, appointments: 3 }] } },
  { id: "psicologia", demand: { days: [{ day: 1, appointments: 1 }, { day: 6, appointments: 3 }], hours: [{ hour: 9, appointments: 4 }] } },
] as Parameters<typeof demandOf>[0];
const one = demandOf(categories, "dental")!;
ok(same(one.days.map((d) => d.day), [1, 2, 3, 4, 5, 6, 0]) && one.days[0].appointments === 5 && one.days[6].appointments === 2, "un tipo: de lunes a domingo, con los días sin citas en cero", one.days);
ok(same(one.hours, [{ hour: 8, appointments: 4 }, { hour: 9, appointments: 0 }, { hour: 10, appointments: 0 }, { hour: 11, appointments: 3 }]), "las horas, de la primera a la última sin huecos", one.hours);
const all = demandOf(categories, "all")!;
ok(all.days[0].appointments === 6 && all.days[5].appointments === 3 && same(all.hours.map((h) => h.appointments), [4, 4, 0, 3]), "todos los tipos juntos", all);
ok(demandOf(categories, "otro") === null && demandOf([{ id: "x" }] as Parameters<typeof demandOf>[0], "all") === null, "un tipo que no está, o una foto de antes de la 057: null");

if (failures) {
  console.error(`\n${failures} comprobación(es) fallaron`);
  process.exit(1);
}
console.log("\nTodo bien: la dirección, los meses, las frases de cada periodo, los pasteles y la demanda.");
