/**
 * El rediseño de la analítica del super admin (spec 066): `npm run check:analytics-view`.
 *
 * - analytics-view.ts con una foto de prueba: las cifras de la franja (citas y su cambio, «nuevo», varias monedas,
 *   reservas online, sin cerrar, salud con y sin mes), los totales de «Comparar» con filtros, los motivos de salud
 *   contados, las frases para ventas sin las que dan 0 y las filas de cada tipo.
 * - El movimiento (constitución 1.60.0): las medidas de analytics-motion.ts frente a las del CSS, todo en menos de un
 *   segundo, la última barra dentro de `data-entering` y el bloque de «reducir movimiento».
 * - Las pestañas sin «Ver como tabla» ni donas.
 *
 * Node ejecuta los .ts directamente; el gancho de abajo resuelve el alias `@/` y los imports sin extensión de src/ como
 * lo hace Vite. Sale con código 1 si algo falla.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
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

const { compareTotals, platformKpis, reasonTally, salesLines, sumBusinesses, typeRows } = await import("../src/features/admin/analytics/analytics-view.ts");
const motion = await import("../src/features/admin/analytics/analytics-motion.ts");

let failures = 0;
const ok = (cond: unknown, label: string, extra?: unknown) => {
  if (cond) console.log("  ✓", label);
  else {
    failures++;
    console.log("  ✗", label, extra === undefined ? "" : JSON.stringify(extra).slice(0, 600));
  }
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/* ------------------------------------------------------------ la foto de prueba -- */

type Group = "healthy" | "risk" | "critical";
interface FakeBusiness {
  id: string;
  name: string;
  status: "active" | "suspended";
  currency: string;
  appointments: number;
  previousAppointments: number;
  unclosed: number;
  estimatedRevenue: number;
  collected: number;
  category: { id: string | null; name: string };
  health: { group: Group; score: number; reasons: string[] };
}
const business = (name: string, fields: Partial<FakeBusiness> = {}): FakeBusiness => ({
  id: name.toLowerCase().replace(/\s+/g, "-"),
  name,
  status: "active",
  currency: "USD",
  appointments: 0,
  previousAppointments: 0,
  unclosed: 0,
  estimatedRevenue: 0,
  collected: 0,
  category: { id: "dentistry", name: "Odontología" },
  health: { group: "healthy", score: 100, reasons: [] },
  ...fields,
});

const LOGIN = "Nadie del equipo entra hace más de 90 días";
const NEVER = "Nadie del equipo ha entrado todavía";
const LIMIT = "Cerca del tope de su plan";
const businesses = [
  business("Clínica Sol", { appointments: 40, previousAppointments: 10, unclosed: 2, estimatedRevenue: 800, collected: 300, health: { group: "healthy", score: 70, reasons: [LOGIN] } }),
  business("Dental Luna", { appointments: 20, previousAppointments: 10, estimatedRevenue: 400, health: { group: "risk", score: 55, reasons: [LOGIN, LIMIT, LOGIN] } }),
  business("Estudio Mar", { appointments: 6, category: { id: "beauty", name: "Belleza" }, unclosed: 1, health: { group: "critical", score: 30, reasons: [NEVER, LOGIN] } }),
  business("Fisio Nube", { appointments: 20, category: { id: null, name: "Sin tipo" } }),
  business("Cerrado", { status: "suspended", appointments: 99, previousAppointments: 99, unclosed: 9, health: { group: "critical", score: 0, reasons: [LIMIT] } }),
];
const platform = {
  businesses: { active: 4, total: 5 },
  appointments: 100,
  online: 21,
  reminders: 0,
  confirmations: 1,
  newClients: 3,
  adoption: {},
  booked: 86,
  rates: { onlineRate: 0.25, noShowRate: 0.1, cancelRate: 0.14, confirmRate: null },
};
const category = (id: string | null, name: string, fewData: boolean) => ({
  id,
  name,
  businesses: 1,
  withData: fewData ? 0 : 3,
  medians: { onlineRate: null, noShowRate: null, cancelRate: null, confirmRate: null },
  averageTicket: null,
  appointmentsPerAgenda: null,
  topDays: [
    { day: 3, appointments: 9 },
    { day: 1, appointments: 5 },
    { day: 5, appointments: 2 },
  ],
  topHours: [
    { hour: 10, appointments: 7 },
    { hour: 15, appointments: 4 },
    { hour: 9, appointments: 1 },
  ],
  fewData,
});
const snapshot = {
  computedAt: "2026-12-17T12:20:00.000Z",
  periodDays: 30,
  from: "2026-11-17",
  to: "2026-12-17",
  businesses,
  categories: [category("beauty", "Belleza", true), category("dentistry", "Odontología", false), category(null, "Sin tipo", true)],
  platform,
  // Una foto a medias: sólo lo que leen las funciones.
} as any;

/* ------------------------------------------------------------------- los días -- */

console.log("Los días (spec 081)");
{
  const { daysOf, dayRows, dayPeak, pairOf, trend, rateChange } = (await import(pathToFileURL(path.join(SRC, "features/admin/analytics/analytics-days.ts")).href)) as typeof import("../src/features/admin/analytics/analytics-days.ts");
  const days = (appointments: number[], online: number[], completed: number[], noShow: number[]) => ({ appointments, online, completed, noShow, revenue: completed.map((value) => value * 10) });
  const with_ = (status: string, current: ReturnType<typeof days>, previous: ReturnType<typeof days>) => ({ status, daily: { current, previous } });
  const one = with_("active", days([1, 2, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]), days([1, 1], [0, 0], [1, 0], [0, 1]));
  const two = with_("active", days([3, 0, 4], [0, 0, 3], [3, 0, 4], [0, 0, 0]), days([2, 0], [1, 0], [2, 0], [0, 0]));
  const off = with_("suspended", days([9, 9, 9], [9, 9, 9], [9, 9, 9], [0, 0, 0]), days([9, 9], [9, 9], [9, 9], [0, 0]));
  const all = daysOf({ businesses: [one, two, off] } as any)!;
  ok(same(all.current.appointments, [4, 2, 4]) && same(all.previous.appointments, [3, 1]), "suma los negocios activos, día por día", all);
  const rows = dayRows(all, "appointments", "2026-11-29");
  ok(same(rows.map((row) => [row.date, row.label, row.current, row.previous]), [["2026-11-29", "29 nov", 4, 3], ["2026-11-30", "30 nov", 2, 1], ["2026-12-01", "1 dic", 4, null]]), "cada día con su fecha y el del periodo anterior; sin él, nada", rows);
  ok(dayPeak(rows).peak?.label === "29 nov" && Math.abs(dayPeak(rows).average - 10 / 3) < 1e-9 && dayPeak([]).average === 0, "el promedio y el día con más");
  ok(same(pairOf(all, "revenue"), { current: 90, previous: 30 }), "los ingresos de los dos periodos", pairOf(all, "revenue"));
  ok(rateChange(all, "online").points === 15 && rateChange(all, "noShow").points === -15, "los puntos: online 40 % antes 25 %, inasistencias 10 % antes 25 %", [rateChange(all, "online"), rateChange(all, "noShow")]);
  ok(trend(Array.from({ length: 30 }, () => 1)).length === 10 && same(trend(Array.from({ length: 31 }, () => 1)).slice(-2), [4, 4]) && trend(Array.from({ length: 31 }, () => 1)).reduce((sum, value) => sum + value, 0) === 31, "la mini gráfica, en 10 tramos o menos, con el último entero");
  ok(daysOf({ businesses: [one, { status: "active" }] } as any) === null && daysOf({ businesses: [] }) === null, "una foto de antes no los trae");
}

/* ------------------------------------------------------------------- la franja -- */

console.log("La franja");
const kpis = platformKpis(snapshot);
ok(kpis.businesses === 4, "sólo los negocios activos (el suspendido no suma)", kpis.businesses);
ok(kpis.appointments === 86 && kpis.previousAppointments === 20, "citas y antes", [kpis.appointments, kpis.previousAppointments]);
ok(Math.abs((kpis.growth as number) - 66 / 20) < 1e-9, "el cambio: (86 − 20) / 20", kpis.growth);
ok(kpis.estimatedRevenue === 1200 && kpis.collected === 300 && same(kpis.currencies, ["USD"]), "ingresos estimados y cobrado, una moneda");
ok(kpis.unclosed === 3 && kpis.unclosedBusinesses === 2, "sin cerrar y en cuántos negocios", [kpis.unclosed, kpis.unclosedBusinesses]);
ok(kpis.healthy === 2 && kpis.atRisk === 2 && kpis.showHealth, "salud: 2 sanos, 2 en riesgo o críticos, se muestra sin mes");
ok(kpis.onlineRate === 0.25 && kpis.online === 21 && kpis.booked === 86, "reservas online de la foto (tasa, online y de cuántas)");
const old = platformKpis({ ...snapshot, platform: { ...platform, rates: undefined } });
ok(Math.abs((old.onlineRate ?? 0) - 21 / 86) < 1e-9, "sin la tasa (una foto de antes), online entre citas");
const older = platformKpis({ ...snapshot, platform: { ...platform, rates: undefined, booked: undefined } });
ok(older.onlineRate === null && older.booked === null, "sin la tasa ni las citas: sin dato");
ok(!platformKpis({ ...snapshot, month: { month: "2026-11" } }).showHealth, "con un mes, sin «Salud» (es de hoy)");
const fresh = sumBusinesses([business("Nuevo", { appointments: 4 })] as never);
ok(fresh.growth === "new", "antes 0 y ahora no: «nuevo»");
ok(sumBusinesses([business("Quieto")] as never).growth === null, "sin citas en ninguno: sin cambio");
const mixed = sumBusinesses([business("A"), business("B", { currency: "COP" })] as never);
ok(same(mixed.currencies, ["COP", "USD"]), "varias monedas, ordenadas (no se suman)", mixed.currencies);

/* ---------------------------------------------------------------- Comparar -- */

console.log("Los totales de «Comparar»");
const active = businesses.filter((item) => item.status === "active") as never[];
const filtered = compareTotals(active.slice(0, 2), active);
ok(filtered?.appointments === 60 && filtered?.businesses === 2, "con filtros: los que se ven", filtered);
ok(compareTotals(active, active) === null, "sin filtros: sin fila de totales");
ok(compareTotals([], active) === null, "sin resultados: sin fila de totales");

/* ------------------------------------------------------------------- la salud -- */

console.log("Lo que más les resta");
const tally = reasonTally(businesses as never);
ok(same(tally[0], { reason: LOGIN, businesses: 3 }), "el más repetido primero; un motivo repetido en un negocio cuenta una vez", tally);
ok(tally.length === 3 && !tally.some((item) => item.reason === LIMIT && item.businesses > 1), "el suspendido no cuenta", tally);
ok(same(reasonTally(businesses as never, 1).length, 1), "con un tope");
ok(reasonTally([business("Sano")] as never).length === 0, "sin motivos: vacío");

/* ----------------------------------------------------------------- las ventas -- */

console.log("Las frases para ventas");
const lines = salesLines(snapshot);
ok(lines.length === 4 && !lines.some((line) => line.includes("recordatorio")), "sin la de 0 recordatorios", lines);
ok(lines.includes("1 paciente confirmó su cita con «Confirmo que voy» en los últimos 30 días."), "una confirmación, en singular");
ok(lines[0] === "Agenda360 gestionó 100 citas en los últimos 30 días.", "con el periodo", lines[0]);
ok(salesLines({ ...snapshot, platform: { ...platform, appointments: 0, online: 0, confirmations: 0, newClients: 0 } }).length === 0, "todas en 0: ninguna");

/* ------------------------------------------------------------------ los tipos -- */

console.log("Cada tipo de negocio");
const rows = typeRows(snapshot);
ok(same(rows.map((row) => row.key), ["dentistry", "sin-tipo", "beauty"]), "de más a menos citas; «Sin tipo» con su clave", rows.map((row) => row.key));
ok(rows[0].appointments === 60 && same(rows[0].members.map((item) => item.name), ["Clínica Sol", "Dental Luna"]), "citas y negocios del tipo, de más a menos");
ok(rows[0].topDays.length === 2 && rows[0].topHours.length === 2 && rows[0].category.topDays.length === 3, "dos días y dos horas en la fila; los tres al abrirla");
ok(rows[2].category.fewData && !rows[0].category.fewData, "«pocos datos» del tipo");
ok(!rows.some((row) => row.members.some((item) => item.status !== "active")), "sin suspendidos");

/* ----------------------------------------------------------------- el movimiento -- */

console.log("El movimiento");
const css = readFileSync(path.join(SRC, "index.css"), "utf8");
const start = css.indexOf("@keyframes analytics-enter");
const block = start === -1 ? "" : css.slice(start);
const duration = (name: string) => Number(block.match(new RegExp(`animation:\\s*${name}\\s+(\\d+)ms`))?.[1] ?? Number.NaN);
ok(block !== "", "las animaciones de la analítica están en index.css");
ok(duration("analytics-enter") === motion.ENTER_MS, "el fundido del CSS es el de analytics-motion.ts", duration("analytics-enter"));
ok(duration("analytics-grow-x") === motion.GROW_MS && duration("analytics-grow-y") === motion.GROW_MS, "las barras del CSS son las de analytics-motion.ts");
ok(/\[data-entering\]\s+\.analytics-grow-x/.test(block) && /\[data-entering\]\.analytics-panel/.test(block), "sólo animan dentro de [data-entering]");
ok(motion.GROW_MS + motion.GROW_MAX_DELAY_MS <= motion.ENTERING_MS, "la última barra termina mientras está data-entering");
ok(
  [motion.ENTERING_MS, motion.ENTER_MS, motion.GROW_MS + motion.GROW_MAX_DELAY_MS, motion.CHART_ANIMATION_MS, motion.COUNT_UP_MS].every((ms) => ms < 1000),
  "todo dura menos de un segundo",
);
const reduce = block.match(/@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";
ok(
  ["[data-entering].analytics-panel", "[data-entering] .analytics-grow-x", "[data-entering] .analytics-grow-y"].every((selector) => reduce.includes(selector)) &&
    /animation:\s*none/.test(reduce),
  "con «reducir movimiento», ninguna",
);
// Las tarjetas de todo el panel (spec 082): las mismas medidas, y nada con «reducir movimiento».
const cards = css.slice(css.indexOf(".panel-rise,"));
const cardsReduce = cards.match(/@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";
ok(
  [".panel-rise", '[data-admin-panel] [data-slot="card"]', ".panel-grow-x", ".panel-grow-y", ".panel-draw", ".panel-pop"].every((selector) => cardsReduce.includes(selector)) && /animation:\s*none/.test(cardsReduce),
  "ni en las tarjetas del resto del panel",
);
ok((cards.match(new RegExp(`analytics-grow-[xy] ${motion.GROW_MS}ms`, "g")) ?? []).length === 2, "cuyas barras crecen igual");
ok(Number(cards.match(/animation: panel-draw (\d+)ms/)?.[1]) + 200 <= motion.ENTERING_MS, "y sus mini gráficas terminan a tiempo");
ok(motion.growDelay(0) === "0ms" && motion.growDelay(3) === "120ms" && motion.growDelay(50) === "240ms" && motion.growDelay(-1) === "0ms", "growDelay: de 40 en 40 ms, con tope");

/* ------------------------------------------------------- sin «Ver como tabla» -- */

console.log("Las pestañas");
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? files(full) : /\.tsx?$/.test(name) ? [full] : [];
  });
// La hoja del negocio, su gráfica y la tarjeta de los días (spec 081) la llevan: sus cifras no están escritas en otro sitio.
const SHEET = ["days-hero.tsx", "business-analytics-sheet.tsx", "business-months-chart.tsx"];
const analytics = [...files(path.join(SRC, "features/admin/analytics")), path.join(SRC, "pages/admin/admin-analytics-page.tsx")].filter(
  (file) => !SHEET.includes(path.basename(file)),
);
const offenders = analytics.filter((file) => /ChartTable|donut-chart|DonutChart|Ver como tabla/.test(readFileSync(file, "utf8")));
ok(offenders.length === 0, "ninguna lleva «Ver como tabla» ni una dona", offenders.map((file) => path.relative(SRC, file)));
ok(!existsSync(path.join(SRC, "features/admin/analytics/charts/donut-chart.tsx")), "la dona ya no existe");

if (failures > 0) {
  console.log(`\n${failures} comprobación(es) fallaron.`);
  process.exit(1);
}
console.log("\nTodo bien.");
