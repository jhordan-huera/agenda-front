/**
 * Planes, Usuarios y Categorías del super admin (spec 081, parte 2): `npm run check:admin-modules`.
 *
 * Lo que deja cada plan y cuál va en la tarjeta grande; las cuentas por mes, por rol y las que entraron en la semana; los días contados, y
 * cuánto se usa cada categoría.
 *
 * Node ejecuta los .ts directamente; el gancho de abajo resuelve el alias `@/` y los imports sin extensión de src/ como
 * lo hace Vite. Sale con código 1 si algo falla.
 */
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { AccountDay, AdminBusinessCategory, AdminBusinessSummary, AdminUserSummary, BusinessRole, PlanId } from "../src/types/index.ts";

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
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const plans = (await load("features/admin/plans/plans.ts")) as typeof import("../src/features/admin/plans/plans.ts");
const accounts = (await load("features/admin/users/accounts.ts")) as typeof import("../src/features/admin/users/accounts.ts");
const categories = (await load("features/admin/categories/categories.ts")) as typeof import("../src/features/admin/categories/categories.ts");
const TODAY = "2026-12-29";

console.log("Planes");
const business = (plan: PlanId, monthlyFee: number | undefined, over: { status?: string; category?: string; recent?: number[] } = {}) =>
  ({ business: { status: over.status ?? "active", category: over.category ?? "a" }, subscription: { plan }, usage: { professionals: 2 }, monthlyFee, recent: over.recent }) as unknown as AdminBusinessSummary;
const figures = plans.planFigures([business("free", 0), business("pro", 14.99), business("pro", 14.99, { status: "suspended" }), business("business", 45.99)]);
ok(same(figures, [{ id: "free", businesses: 1, agendas: 2, income: 0 }, { id: "pro", businesses: 2, agendas: 4, income: 14.99 }, { id: "business", businesses: 1, agendas: 2, income: 45.99 }]), "cuentan todos, y el ingreso sólo de los activos", figures);
ok(plans.featuredPlan(figures) === "pro" && plans.featuredPlan(plans.planFigures([])) === "pro", "la tarjeta grande: el de pago con más negocios; si empatan, Pro");
ok(plans.planFigures([business("pro", undefined)]).every(({ income }) => income === null), "con una API anterior, sin ingresos");

console.log("Usuarios");
const user = (over: { created?: string; role?: BusinessRole | BusinessRole[]; seen?: string | null; active?: boolean; admin?: boolean } = {}) =>
  ({
    user: { createdAt: over.created ?? "2026-10-05T15:00:00Z", isActive: over.active ?? true, platformRole: over.admin ? "super_admin" : null },
    memberships: [over.role ?? []].flat().map((role) => ({ businessId: "1", businessName: "Uno", role })),
    ...("seen" in over ? { lastSignInAt: over.seen } : { lastSignInAt: null }),
  }) as unknown as AdminUserSummary;
const rows = [
  user({ role: "owner", seen: "2026-12-29T14:12:00Z", created: "2026-12-01T15:00:00Z" }),
  // A las 23:30 del 30 de noviembre en Ecuador.
  user({ role: ["professional", "owner"], seen: "2026-12-23T05:30:00Z", created: "2026-12-01T04:30:00Z" }),
  user({ role: "staff", seen: "2026-12-22T15:00:00Z" }),
  user({ role: "admin", seen: "2026-12-28T15:00:00Z", active: false }),
  user(),
  user({ admin: true, seen: "2026-12-29T15:00:00Z" }),
];
const summary = accounts.accountFigures(rows, TODAY);
ok(same(summary, { total: 6, fresh: 1, byMonth: [0, 0, 0, 4, 5, 6], week: { entered: 2, of: 4 } }), "las nuevas, las de cada mes y las que entraron en siete días, sin el super admin ni las desactivadas", summary);
ok(accounts.accountFigures([user({ seen: undefined })], TODAY).week === null, "con una API anterior, sin las de la semana");
ok(same(accounts.byRole(rows).map(({ label, count }) => `${label} ${count}`), ["Propietarios 2", "Administradores 1", "Recepción 1", "Super admin 1", "Sin negocio 1"]), "cada cuenta una vez, con su rol más alto", accounts.byRole(rows));
ok(same(["2026-12-29T14:12:00Z", "2026-12-28T15:00:00Z", "2026-12-26T15:00:00Z", null, undefined].map((iso) => accounts.lastSeenText(iso, TODAY)), ["Hoy, 09:12", "Ayer", "Hace 3 días", "Nunca", null]), "cuándo entró por última vez");
const days: AccountDay[] = [{ date: "2026-12-27", accounts: 4 }, { date: "2026-12-28", accounts: 7 }, { date: TODAY, accounts: 1 }];
ok(accounts.daysSummary(days, TODAY).average === 5.5 && accounts.daysSummary(days.slice(-1), TODAY).average === 0, "el promedio no cuenta el día de hoy, que va a medias");

console.log("Categorías");
const category = (id: string, businessCount: number) => ({ id, name: id.toUpperCase(), businessCount }) as unknown as AdminBusinessCategory;
const list = [category("a", 2), category("b", 1), category("c", 0), category("d", 1)];
const use = categories.categoryUse(list, [business("pro", 1, { recent: [1, 2] }), business("pro", 1, { recent: [9], status: "suspended" }), business("pro", 1, { category: "b", recent: [5] }), business("pro", 1, { category: "d", recent: [0] })]);
ok(same(use, [{ id: "b", name: "B", businesses: 1, appointments: 5 }, { id: "a", name: "A", businesses: 2, appointments: 3 }, { id: "d", name: "D", businesses: 1, appointments: 0 }]), "las que tienen negocios, por sus citas de 30 días y sin las de los suspendidos", use);
ok(same(categories.categoryUse(list, []).map(({ id, appointments }) => [id, appointments]), [["a", null], ["b", null], ["d", null]]), "sin las citas, por negocios");

if (failures) {
  console.error(`\n${failures} comprobaciones de los módulos fallaron`);
  process.exit(1);
}
console.log("\nTodas las comprobaciones de los módulos pasaron");
