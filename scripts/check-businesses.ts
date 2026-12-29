/**
 * «Negocios» del super admin (spec 081): `npm run check:businesses`.
 *
 * Las altas por mes, los tipos, lo que suman las mensualidades, y lo que dice cada fila: su plan, cuánto lo llenó y lo que paga.
 *
 * Node ejecuta los .ts directamente; el gancho de abajo resuelve el alias `@/` y los imports sin extensión de src/ como
 * lo hace Vite. Sale con código 1 si algo falla.
 */
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { AdminBusinessSummary, PlanId } from "../src/types/index.ts";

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
const b = (await load("features/admin/businesses/businesses.ts")) as typeof import("../src/features/admin/businesses/businesses.ts");
const same = (a: unknown, c: unknown) => JSON.stringify(a) === JSON.stringify(c);

const TODAY = "2026-12-29";
type Limits = AdminBusinessSummary["usage"]["limits"];
const LIMITS: Record<PlanId, Limits> = {
  free: { appointmentsPerMonth: 5, clients: 5, users: 1, professionals: 1 },
  pro: { appointmentsPerMonth: null, clients: null, users: 3, professionals: 1 },
  business: { appointmentsPerMonth: null, clients: null, users: null, professionals: 3 },
};
const row = (plan: PlanId, over: { created?: string; category?: string; status?: string; fee?: number; used?: [number, number, number]; since?: string; recent?: number[] } = {}) => {
  const [appointmentsThisMonth, clients, users] = over.used ?? [0, 0, 1];
  return {
    business: { id: crypto.randomUUID(), name: "Uno", createdAt: over.created ?? "2026-12-10T15:00:00Z", category: over.category ?? "psicologia", status: over.status ?? "active" },
    subscription: { plan, planSince: over.since ?? "2026-12-20T15:00:00Z" },
    usage: { plan, limits: LIMITS[plan], appointmentsThisMonth, clients, users, professionals: 1 },
    monthlyFee: over.fee,
    recent: over.recent,
  } as unknown as AdminBusinessSummary;
};

console.log("Altas y tipos");
const created = ["2026-12-01T15:00:00Z", "2026-12-01T04:30:00Z", "2026-09-10T15:00:00Z", "2025-01-10T15:00:00Z"].map((at) => row("pro", { created: at }));
ok(same(b.signupColumns(created, TODAY).map(({ label, value }) => [label, value]), [["jul", 0], ["ago", 0], ["sep", 1], ["oct", 0], ["nov", 1], ["dic", 1]]), "los seis meses, en la hora de Ecuador", b.signupColumns(created, TODAY));
ok(same(b.totalByMonth(created, TODAY), [1, 1, 2, 2, 3, 4]), "los que había al final de cada mes", b.totalByMonth(created, TODAY));
const typed = "aaabbcdefg".split("").map((category) => row("pro", { category }));
ok(same(b.byType(typed, (id) => (id === "g" ? "" : id.toUpperCase())).map(({ label, count }) => `${label}${count}`), ["A3", "B2", "C1", "D1", "E1", "Otros2"]), "de más a menos, y los que sobran, en «Otros»", b.byType(typed, (id) => id));
ok(b.byType(typed.slice(0, 9), (id) => id).length === 6 && b.byType([row("pro", { category: "x" })], () => "")[0].label === "Sin tipo", "uno solo de más no hace un «Otros»; un tipo borrado es «Sin tipo»");

console.log("Las mensualidades");
ok(same(b.monthlyIncome([row("pro", { fee: 14.99 }), row("business", { fee: 29.99 }), row("free", { fee: 0 }), row("pro", { fee: 9.99, status: "suspended" })]), { total: 44.98, paying: 2 }), "suma los activos que pagan, sin arrastrar decimales");
ok(b.monthlyIncome([row("pro")]) === null && b.feeText(row("pro")) === null, "con una API anterior no salen");
ok(same([b.feeText(row("pro", { fee: 14.99 })), b.feeText(row("free", { fee: 0 })), b.feeText(row("pro", { fee: 0 }))], ["$14,99", "En prueba", "Sin cobro"]), "lo que dice cada fila");

console.log("El plan y su uso");
ok(same(["2026-12-20T15:00:00Z", "2026-12-15T15:00:00Z", "2026-12-14T15:00:00Z", "2026-12-01T15:00:00Z"].map((since) => b.planText(row("free", { since }), TODAY)), ["Free · quedan 6 días", "Free · queda 1 día", "Free · termina hoy", "Free"]), "los días de la prueba");
ok(b.planText(row("free", { status: "suspended" }), TODAY) === "Free" && b.planText(row("pro"), TODAY) === "Pro", "un suspendido o uno que paga, sólo su plan");
ok(same(b.planUse(row("free", { used: [2, 4, 1] })), { share: 0.8, near: true, text: "4 de 5 pacientes" }), "lo más lleno, y avisa desde el 80 %", b.planUse(row("free", { used: [2, 4, 1] })));
ok(same(b.planUse(row("pro", { used: [90, 40, 3] })), { share: 1, near: false, text: "3 de 3 usuarios" }), "sin tope de citas ni pacientes, sus usuarios, que no avisan");
ok(same(b.planUse(row("business", { used: [90, 40, 9] })), { share: null, near: false, text: "Sin tope" }) && b.planUse(row("free", { used: [7, 0, 1] })).share === 1, "sin ningún tope lo dice, y pasarse no se sale de la barra");
ok(b.recentTotal(row("pro", { recent: [1, 2, 3] })) === 6 && b.recentTotal(row("pro")) === null, "sus citas de 30 días");

if (failures) {
  console.error(`\n${failures} comprobaciones de «Negocios» fallaron`);
  process.exit(1);
}
console.log("\nTodas las comprobaciones de «Negocios» pasaron");
