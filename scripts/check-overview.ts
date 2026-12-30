/**
 * El Resumen del super admin (spec 080): `npm run check:overview`.
 *
 * - «Por resolver»: el orden, los textos con uno y con varios, lo que falla en el sistema, y que cuente lo mismo que el menú.
 * - Las oportunidades: cada negocio una vez y a quién se le ofrece un plan.
 * - Las series de las gráficas y las cifras en dólares.
 * - La salud: cuándo cada una pasa a «Revisar» o a «Problema».
 *
 * Node ejecuta los .ts directamente; el gancho de abajo resuelve el alias `@/` y los imports sin extensión de src/ como
 * lo hace Vite. Sale con código 1 si algo falla.
 */
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { AdminBusinessSummary, PlatformStats } from "../src/types/index.ts";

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

let failures = 0;
const ok = (cond: unknown, label: string, extra?: unknown) => {
  if (cond) return console.log("  ✓", label);
  failures++;
  console.log("  ✗", label, extra === undefined ? "" : JSON.stringify(extra).slice(0, 600));
};
const load = (file: string) => import(pathToFileURL(path.join(SRC, file)).href);
// Los íconos son componentes: aquí sólo importan los estados.
const { todoOf, opportunitiesOf, accumulate, trendOf, businessesTrend, busiest, shortUsd, usd, shortMonth } = (await load("features/admin/overview/overview.ts")) as typeof import("../src/features/admin/overview/overview.ts");

const biz = (name: string) => ({ id: name, name });
const none = { billing: { inReview: 0, overdue: 0 }, requests: [], rewards: [], problems: [] };

console.log("Por resolver");
ok(todoOf(none).length === 0, "sin nada pendiente, no hay ninguno");
ok(todoOf({ ...none, billing: undefined }).length === 0, "una API sin cobros no falla");
let items = todoOf({
  billing: { inReview: 1, overdue: 3, oldest: { inReview: { business: biz("Uno"), amount: 14.99, daysLate: 2 }, overdue: { business: biz("Dos"), amount: 9.99, daysLate: 6 } } },
  requests: [
    { status: "pending", businessName: "Tres", requestedPlan: "pro" },
    { status: "approved", businessName: "Ya resuelta", requestedPlan: "pro" },
  ],
  rewards: [{ referrer: biz("Cuatro") }, { referrer: biz("Cuatro") }, { referrer: biz("Cinco") }],
  problems: ["Copia de seguridad"],
});
ok(items.map((item) => item.key).join() === "health,review,overdue,plans,rewards", "lo más urgente primero", items);
ok(items.reduce((sum, item) => sum + item.count, 0) === 1 + 1 + 3 + 1 + 3, "suma cada pendiente, sin las solicitudes ya resueltas", items);
ok(items[1].title === "1 comprobante" && items[1].detail === "Uno · $14,99", "con uno, de quién es y cuánto", items[1]);
ok(items[2].title === "3 cobros atrasados" && items[2].detail === "Dos y 2 más", "con varios, el más atrasado y cuántos más", items[2]);
ok(items[3].detail === "Tres · Pro", "la solicitud dice el plan que pide", items[3]);
ok(items[4].title === "3 descuentos" && items[4].detail === "Cuatro y 1 más", "los descuentos se cuentan todos; los negocios, una vez", items[4]);
items = todoOf({ ...none, billing: { inReview: 2, overdue: 1 } });
ok(items[0].detail === "Por revisar" && items[1].detail === "De las mensualidades", "una API anterior no dice de quién son, y se entiende igual", items);

items = todoOf({ ...none, stalled: [{ id: "s", name: "Seis", days: 4 }, { id: "t", name: "Siete", days: 3 }] });
ok(items.length === 1 && items[0].title === "2 negocios sin empezar" && items[0].detail === "Seis y 1 más" && items[0].to === "/admin/businesses/s", "los negocios sin empezar (spec 082) abren el más antiguo", items);

console.log("Oportunidades");
const TODAY = "2026-12-29";
const summary = (name: string, plan: "free" | "pro" | "business", used: number, limit: number | null, growth: [number, number], daysIdle = 0) =>
  ({
    business: { ...biz(name), status: "active", createdAt: "2026-01-01T15:00:00Z" },
    usage: { plan, appointmentsThisMonth: used, clients: 0, limits: { appointmentsPerMonth: limit, clients: null, users: null, professionals: null } },
    lastActivityAt: new Date(Date.parse(`${TODAY}T15:00:00Z`) - daysIdle * 86_400_000).toISOString(),
    growth: { current: growth[0], previous: growth[1] },
  }) as unknown as AdminBusinessSummary;
const list = [
  summary("Lleno", "free", 5, 5, [10, 5]),
  summary("Quieto", "pro", 0, null, [0, 9], 20),
  summary("Crece", "pro", 30, null, [30, 10]),
  summary("Grande", "business", 90, null, [90, 10]),
];
const found = opportunitiesOf(list, TODAY);
ok(found.map((item) => item.name).join() === "Lleno,Quieto,Crece", "cada uno una vez; a quien ya tiene el plan mayor no se le ofrece nada", found);
ok(found[0].action === "Ofrecer Pro" && found[1].action === "Escribirle" && found[2].action === "Ofrecer Business", "y qué conviene hacer con cada uno", found);
ok(busiest(list).map(({ business }) => business.name).join() === "Grande,Crece,Lleno,Quieto", "«Citas por negocio», del que más tiene al que menos", busiest(list));

console.log("Series y cifras");
const day = (appointments: number) => ({ appointments, onlineBookings: 0, newClients: 0 });
const daily = [
  { day: 1, current: day(2), previous: day(1) },
  { day: 2, current: day(3), previous: day(0) },
  { day: 3, current: null, previous: day(4) },
];
ok(JSON.stringify(accumulate(daily, "appointments")) === JSON.stringify([{ day: 1, current: 2, previous: 1 }, { day: 2, current: 5, previous: 1 }, { day: 3, current: null, previous: 5 }]), "acumula y corta la línea después de hoy");
ok(trendOf(daily, "appointments").join() === "2,5" && trendOf(undefined, "appointments").length === 0, "la mini gráfica llega hasta hoy, y sin datos no falla");
const months = [0, 3, 0, 1, 1, 1].map((count, index) => ({ month: `2026-${String(index + 7).padStart(2, "0")}`, count }));
ok(businessesTrend({ businesses: { total: 7, active: 6, suspended: 1, newThisMonth: 1 }, signupsByMonth: months }).join() === "1,4,4,5,6,7", "los negocios que había al final de cada mes");
ok([146, 146.4, 9.99, 0, 1250, 12500].map(shortUsd).join(" ") === "$146 $146 $9,99 $0 $1.250 $12.500", "las cifras cortas de las columnas", [146, 146.4, 9.99, 0, 1250, 12500].map(shortUsd));
ok(usd(146) === "$146" && usd(146.5) === "$146,50", "la cifra grande lleva centavos sólo si los hay");
ok(shortMonth("2026-09") === "sep" && shortMonth("2026-01") === "ene", "los meses, en tres letras", [shortMonth("2026-09"), shortMonth("2026-01")]);

console.log("La salud");
{
  const source = await import("node:fs").then(({ readFileSync }) => readFileSync(path.join(SRC, "features/admin/overview/health-tiles.ts"), "utf8"));
  // Sin los íconos (son .tsx), con el mismo código.
  const { stripTypeScriptTypes } = await import("node:module");
  const code = stripTypeScriptTypes(source)
    .replace(/import \{[^}]*\} from "@\/components\/icons";/, "const Database=0,DatabaseBackup=0,Gauge=0,Mail=0,ShieldAlert=0,Timer=0;")
    .replace('"@/lib/format"', JSON.stringify(pathToFileURL(path.join(SRC, "lib/format.ts")).href))
    .replace('"../sales-lists"', JSON.stringify(pathToFileURL(path.join(SRC, "features/admin/sales-lists.ts")).href));
  const { healthTiles, problemsOf } = (await import(`data:text/javascript,${encodeURIComponent(code)}`)) as typeof import("../src/features/admin/overview/health-tiles.ts");
  const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Guayaquil" }).format(new Date());
  const good: PlatformStats["health"] = {
    emailsToday: { sent: 7, failed: 0, queued: 0 },
    emailQuota: { quota: 500, sent24h: 7, patientLimit: 480, waiting: { patient: 0, business: 0 } },
    cron: { lastRunAt: minutesAgo(4), failures: 0 },
    backup: { ranAt: minutesAgo(5), ok: true, sizeBytes: 6_501_171, error: "" },
    database: { sizeBytes: 41 * 1024 * 1024, limitBytes: 500 * 1024 * 1024 },
    security: { failedLogins24h: 3, accountsOnAlert: 0 },
    emailsByDay: [],
  };
  const tiles = healthTiles(good, today, undefined);
  ok(tiles.length === 6 && tiles.every((tile) => tile.status === "ok") && problemsOf(tiles).length === 0, "todo bien: seis en verde y nada por resolver", tiles.map((tile) => [tile.key, tile.status]));
  ok(tiles.find((tile) => tile.key === "database")!.main === "41 MB de 500 MB", "los tamaños, sin decimales de sobra", tiles.find((tile) => tile.key === "database"));
  const bad = healthTiles({ ...good, cron: { lastRunAt: minutesAgo(300), failures: 0 }, backup: { ...good.backup!, ok: false, error: "falló" }, security: { failedLogins24h: 20, accountsOnAlert: 1 }, emailsToday: { sent: 1, failed: 2, queued: 0 } }, today, undefined);
  ok(problemsOf(bad).join() === "Cron,Copia de seguridad,Seguridad", "el cron parado, la copia fallida y una cuenta en alerta van a «Por resolver»; unos emails fallidos, no", problemsOf(bad));
}

console.log(failures ? `\n${failures} comprobación(es) fallaron` : "\nTodo bien");
process.exitCode = failures ? 1 : 0;
