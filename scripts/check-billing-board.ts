/**
 * «Cobros» del super admin (specs 068 y 069): `npm run check:billing-board`.
 *
 * - billing-board.ts con cobros de prueba y la fecha fija: las cuatro cifras (los rechazados en «Por pagar», los
 *   anulados en ninguna, sin arrastrar decimales), los grupos y su orden, lo que dice cada fila, los cobros que no caben
 *   y la dirección (`?estado=` y `?mes=`, también las de antes).
 * - Los motivos de un toque, frente a la validación que usa la API.
 * - Al día y los próximos cobros (spec 069): cuándo sale «Todo al día», cómo se dice cada fecha y el total.
 * - Las columnas de lo cobrado (spec 081).
 *
 * Node ejecuta los .ts directamente; el gancho de abajo resuelve el alias `@/` y los imports sin extensión de src/ como
 * lo hace Vite. Sale con código 1 si algo falla.
 */
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { AdminBillingCharge, AdminBillingFilter } from "../src/types/index.ts";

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

const board = await import("../src/features/admin/billing/billing-board.ts");
const { billingReasonSchema } = await import("../src/lib/validations/admin.ts");

let failures = 0;
const ok = (cond: unknown, label: string, extra?: unknown) => {
  if (cond) console.log("  ✓", label);
  else {
    failures++;
    console.log("  ✗", label, extra === undefined ? "" : JSON.stringify(extra).slice(0, 600));
  }
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const TODAY = "2026-12-20";
const charge = (id: string, over: Partial<AdminBillingCharge>): AdminBillingCharge => ({
  id,
  dueDate: "2026-12-18",
  baseAmount: 19.99,
  referralDiscount: 0,
  referralCount: 0,
  amount: 19.99,
  status: "due",
  rejectionReason: null,
  voidReason: null,
  paidMethod: null,
  paidAt: null,
  receipt: null,
  createdAt: "2026-12-18T05:00:00.000Z",
  business: { id: `negocio-${id}`, name: `Negocio ${id}` },
  overdueInDays: 0,
  daysLate: 0,
  paidNote: null,
  reviewedByName: null,
  updatedAt: "2026-12-18T05:00:00.000Z",
  ...over,
});
const receipt = (createdAt: string) => ({ id: "r", fileName: "a.jpg", contentType: "image/jpeg", sizeBytes: 1, createdAt });

// El comprobante se subió el 19 a las 23:30 de Ecuador: en UTC ya es el 20.
const review = charge("review", { status: "in_review", amount: 18.49, referralDiscount: 1.5, referralCount: 1, receipt: receipt("2026-12-20T04:30:00.000Z") });
const reviewAgain = charge("otra", { status: "in_review", rejectionReason: "El monto no coincide", receipt: receipt("2026-12-12T15:00:00.000Z") });
const late = charge("late", { dueDate: "2026-12-09", daysLate: 11 });
const due = charge("due", { dueDate: "2026-12-17", overdueInDays: 2, daysLate: 3 });
const rejected = charge("rejected", { status: "rejected", amount: 9.99, rejectionReason: "No llegó la transferencia" });
const paid = charge("paid", { status: "paid", paidMethod: "transfer", paidAt: "2026-12-02T15:00:00.000Z", dueDate: "2025-11-28" });
const voided = charge("void", { status: "void", voidReason: "Cerró", updatedAt: "2026-12-10T15:00:00.000Z" });
const charges = [review, reviewAgain, late, due, rejected, paid, voided];
const counts: Record<AdminBillingFilter, number> = { in_review: 2, overdue: 1, due: 1, rejected: 1, paid: 1, void: 1 };
const amounts: Record<AdminBillingFilter, number> = { in_review: 38.48, overdue: 19.99, due: 19.99, rejected: 9.99, paid: 19.99, void: 19.99 };
const list = { charges, counts, amounts };

console.log("Las cifras");
const figures = board.figuresOf(list);
ok(
  same(figures.map(({ label, amount, count }) => [label, amount, count]), [["Por revisar", 38.48, 2], ["Atrasado", 19.99, 1], ["Por pagar", 29.98, 2], ["Cobrado", 19.99, 1]]),
  "los rechazados suman en «Por pagar», sin arrastrar decimales, y los anulados en ninguna",
  figures,
);
ok(same(figures.map((figure) => figure.detail), ["2 comprobantes", "1 cobro", "2 cobros", "1 cobro"]), "cada una dice cuántos son", figures);
const zero = { in_review: 0, overdue: 0, due: 0, rejected: 0, paid: 0, void: 0 };
ok(board.figuresOf({ counts: zero, amounts: zero }).every((figure) => figure.detail === "Ninguno" && figure.amount === 0), "en cero, «Ninguno»");

console.log("Los grupos");
const ids = (figure: Parameters<typeof board.groupsOf>[1]) => board.groupsOf(list, figure, "2026-12", TODAY).map((group) => [group.title, group.count, group.charges.map((item) => item.id)]);
ok(
  same(ids(null), [["Necesitan tu revisión", 2, ["review", "otra"]], ["Esperando el pago", 3, ["late", "due", "rejected"]], ["Cobrado en diciembre", 1, ["paid"]]]),
  "en orden, sin los anulados y con el orden de la API",
  ids(null),
);
ok(same(ids("review"), [["Necesitan tu revisión", 2, ["review", "otra"]]]), "«Por revisar», sólo esos");
ok(same(ids("late"), [["Esperando el pago", 1, ["late"]]]), "«Atrasado», sólo los atrasados", ids("late"));
ok(same(ids("due"), [["Esperando el pago", 2, ["due", "rejected"]]]), "«Por pagar», los que están en plazo y los rechazados", ids("due"));
ok(board.groupsOf({ charges: [], counts: zero, amounts: zero }, null, "2026-12", TODAY).length === 0, "los vacíos no salen");
ok(board.monthName("2025-11", TODAY) === "noviembre de 2025" && board.monthName("2026-11", TODAY) === "noviembre", "el año, sólo si no es éste");
ok(board.hiddenCount(list) === 0 && board.hiddenCount({ charges, counts: { ...counts, paid: 13 } }) === 12, "cuántos no caben");

console.log("Lo que dice cada fila");
const line = (item: AdminBillingCharge) => board.statusLine(item, TODAY);
ok(same(line(review), { text: "Comprobante de ayer", tone: "review", details: ["$19,99 − $1,50 por 1 recomendación"] }), "por revisar: el día de Ecuador, no el de UTC, y su descuento", line(review));
ok(same(line(reviewAgain), { text: "Comprobante del 12 dic", tone: "review", details: ["Lo rechazaste antes: El monto no coincide"] }), "y si ya lo rechazaste", line(reviewAgain));
ok(line({ ...review, receipt: receipt("2026-12-20T15:00:00.000Z") }).text === "Comprobante de hoy", "de hoy");
ok(line({ ...review, receipt: null }).text === "En revisión", "con el comprobante ya borrado");
ok(same(line(late), { text: "11 días de atraso", tone: "late", details: [] }), "atrasado", line(late));
ok(same(line(due), { text: "Por pagar", tone: "plain", details: ["Atrasado en 2 días"] }), "en plazo", line(due));
ok(line({ ...due, overdueInDays: 1 }).details[0] === "Atrasado desde mañana", "el último día del plazo");
ok(same(line(rejected), { text: "Rechazado, espera otro comprobante", tone: "plain", details: ["Motivo: No llegó la transferencia"] }), "rechazado, con su motivo", line(rejected));
ok(same(line(paid), { text: "Pagado el 2 dic", tone: "paid", details: [] }), "pagado por transferencia, sin repetirlo (spec 069)", line(paid));
ok(line({ ...paid, paidMethod: "other", paidNote: "Efectivo" }).details[0] === "Sin comprobante: Efectivo", "pagado de otra forma, con su nota");
ok(same(line(voided), { text: "Anulado el 10 dic", tone: "plain", details: ["Motivo: Cerró"] }), "anulado, con su motivo", line(voided));
ok(board.dueText({ status: "due", dueDate: TODAY }, TODAY) === "Vence hoy" && board.dueText(late, TODAY) === "Vencía el 9 dic", "cuándo vence");
ok(board.dueText(paid, TODAY) === "Día de pago: 28 nov 2025", "lo pagado no «vencía», y lleva el año si no es éste", board.dueText(paid, TODAY));

console.log("Los motivos de un toque");
ok(board.REJECT_REASONS.length === 3 && board.REJECT_REASONS.every((reason) => billingReasonSchema.safeParse({ reason }).success), "los tres pasan la validación de la API");

console.log("La dirección");
const view = (query: string) => board.viewFromParams(new URLSearchParams(query), "2026-12");
const VIEWS: [string, ReturnType<typeof view>][] = [
  ["", { figure: null, showVoid: false, month: "2026-12" }],
  ["estado=en-revision", { figure: "review", showVoid: false, month: "2026-12" }],
  ["estado=atrasados", { figure: "late", showVoid: false, month: "2026-12" }],
  ["estado=por-pagar", { figure: "due", showVoid: false, month: "2026-12" }],
  ["estado=pagados&mes=2026-11", { figure: "paid", showVoid: false, month: "2026-11" }],
  ["estado=rechazados", { figure: "due", showVoid: false, month: "2026-12" }],
  ["estado=anulados", { figure: null, showVoid: true, month: "2026-12" }],
  ["estado=otro&mes=2026-13", { figure: null, showVoid: false, month: "2026-12" }],
];
for (const [query, expected] of VIEWS) ok(same(view(query), expected), `«?${query}»`, view(query));
const to = (change: Parameters<typeof board.viewParams>[1], from = "otro=1") => board.viewParams(new URLSearchParams(from), change, "2026-12").toString();
ok(to({ figure: null, showVoid: false, month: "2026-12" }, "estado=pagados&mes=2026-11&otro=1") === "otro=1", "la lista completa del mes actual no lleva nada, y lo demás se conserva");
ok(to({ figure: "late", showVoid: false, month: "2026-11" }) === "otro=1&estado=atrasados&mes=2026-11", "una cifra y un mes pasado");
ok(to({ figure: null, showVoid: true, month: "2026-12" }) === "otro=1&estado=anulados", "los anulados");

console.log("Al día y los próximos cobros (spec 069)");
ok(board.isSettled({ counts: { ...zero, paid: 2, void: 2 } }), "con sólo pagados y anulados, al día");
for (const filter of ["in_review", "overdue", "due", "rejected"] as const) {
  ok(!board.isSettled({ counts: { ...zero, paid: 2, [filter]: 1 } }), `con uno en «${filter}», no`);
}
ok(
  same([board.upcomingText("2026-12-20", TODAY), board.upcomingText("2026-12-21", TODAY), board.upcomingText("2027-01-07", TODAY)], [{ day: "Hoy", left: null }, { day: "Mañana", left: null }, { day: "7 ene", left: "en 18 días" }]),
  "cuándo: hoy, mañana o la fecha y cuánto falta (sin el año, aunque sea el siguiente)",
);
const upcoming = (dueDate: string, amount: number) => ({ business: { id: dueDate, name: dueDate }, dueDate, baseAmount: amount, referralDiscount: 0, referralCount: 0, amount });
ok(board.nextChargeText([], TODAY) === null, "sin negocios que se cobran, sin la línea del próximo cobro");
ok(
  same([board.nextChargeText([upcoming("2026-12-20", 1)], TODAY), board.nextChargeText([upcoming("2026-12-21", 1)], TODAY), board.nextChargeText([upcoming("2026-12-28", 1)], TODAY)], [
    "El próximo cobro es hoy.",
    "El próximo cobro es mañana.",
    "El próximo cobro es el 28 dic.",
  ]),
  "la línea del próximo cobro",
);
ok(board.upcomingTotal([upcoming("a", 14.99), upcoming("b", 14.99), upcoming("c", 0.1), upcoming("d", 0.2)]) === 30.28, "el total, sin arrastrar decimales");

console.log("Las gráficas (spec 081)");
{
  const { paidColumns, usd } = (await import(pathToFileURL(path.join(SRC, "features/admin/overview/overview.ts")).href)) as typeof import("../src/features/admin/overview/overview.ts");
  const columns = paidColumns({ current: 1250, previous: 9.99, byMonth: [{ month: "2026-11", amount: 9.99 }, { month: "2026-12", amount: 1250 }] });
  ok(same(columns.map(({ label, text, spoken }) => [label, text, spoken]), [["nov", "$9,99", "noviembre: $9,99"], ["dic", "$1.250", "diciembre: $1250,00"]]), "cada mes con su cifra, y entera para el lector de pantalla", columns);
  ok(same([usd(146), usd(146.5)], ["$146", "$146,50"]), "sin centavos si no hay");
}

if (failures) {
  console.error(`\n${failures} comprobaciones de «Cobros» fallaron`);
  process.exit(1);
}
console.log("\nTodas las comprobaciones de «Cobros» pasaron");
