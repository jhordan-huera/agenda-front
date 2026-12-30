/**
 * Inicio, el pago en la consulta y las cifras que cuentan (spec 082): `npm run check:today`.
 *
 * - todayTodo: lo que pide atención en «Hoy», en su orden, y a dónde lleva.
 * - isMissingReceipt y paysAtVisit: nunca las dos a la vez.
 * - parseFigure y writeFigure: sólo cuentan las cifras, con su forma; una fecha o una frase, no.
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

const { todayTodo } = await import("../src/features/dashboard/today-todo.ts");
const { isMissingReceipt, paysAtVisit } = await import("../src/lib/payment-reminders.ts");
const { parseFigure, writeFigure } = await import("../src/features/admin/figure-text.ts");
type Appointment = import("../src/types/index.ts").Appointment;

let failures = 0;
function ok(condition: boolean, label: string, detail?: unknown) {
  if (!condition) failures++;
  console.log(`  ${condition ? "✓" : "✗"} ${label}${condition || detail === undefined ? "" : ` ${JSON.stringify(detail)}`}`);
}

const now = { date: "2026-12-30", minutes: 10 * 60 };
const make = (id: string, date: string, startTime: string, extra: Partial<Appointment> = {}) =>
  ({ id, date, startTime, endTime: "23:59", status: "confirmed", price: 25, receiptAt: null, paidAt: null, payAtVisitAt: null, paidOrigin: null, ...extra }) as Appointment;
const business = { paymentReminders: { enabled: true, days: "before_three" as const, atVisit: true } };
const professional = { bankAccounts: [{}] } as never;
const missing = (appointment: Appointment) => isMissingReceipt(appointment, business, professional, now);
const todo = (appointments: Appointment[], extra: { toCloseToday?: number; amount?: number } = {}) =>
  todayTodo({
    appointments,
    now,
    toCloseToday: extra.toCloseToday ?? 0,
    isMissingReceipt: missing,
    payments: { amount: extra.amount ?? 0, clients: 1, sessions: 2 },
    currency: "USD",
    clientName: ({ id }) => `Paciente ${id}`,
  });

console.log("Hoy");
ok(todo([make("a", "2026-12-30", "09:00", { status: "completed", paidAt: "x" })]).length === 0, "sin nada pendiente, ninguna fila");
const all = todo(
  [
    make("p2", "2027-01-05", "09:00", { status: "pending" }),
    make("p1", "2026-12-31", "09:00", { status: "pending", price: 0 }),
    make("r1", "2026-12-29", "09:00", { receiptAt: "x", status: "completed" }),
    make("m1", "2026-12-30", "15:00"),
    make("lejos", "2027-01-09", "15:00"),
    make("ya", "2026-12-30", "09:00"),
    make("c1", "2026-12-31", "10:00", { status: "cancelled", receiptAt: "x" }),
  ],
  { toCloseToday: 2, amount: 50 },
);
ok(all.map((item) => item.key).join() === "close,receipts,pending,missing,payments", "lo más urgente primero", all.map((item) => item.key));
ok(all[0].title === "2 citas de hoy por cerrar" && all[0].to === "?por-cerrar=1", "las de hoy por cerrar abren su lista");
ok(all[2].title === "2 citas por confirmar" && all[2].appointment?.id === "p1" && all[2].detail === "Primero, Paciente p1: mañana a las 09:00", "abre la que toca antes", all[2]);
ok(all[3].title === "1 cita cercana sin comprobante" && all[3].detail === "Paciente m1, hoy a las 15:00", "sólo las de hoy y mañana que no han empezado", all[3]);
ok(all[4].title.includes("por cobrar") && all[4].detail === "De 1 paciente, 2 sesiones" && all[4].state?.filter === "pending", "lo que hay por cobrar", all[4]);

console.log("Pago en la consulta");
const atVisit = make("v", "2026-12-30", "15:00", { payAtVisitAt: "x" });
ok(!missing(atVisit) && paysAtVisit(atVisit), "elegido: «Paga en la consulta» en vez de «Sin comprobante»");
ok(!paysAtVisit({ ...atVisit, receiptAt: "x" }) && !paysAtVisit({ ...atVisit, paidAt: "x" }) && !paysAtVisit({ ...atVisit, status: "completed" }), "con el comprobante, el pago o ya atendida, no sale");
ok(missing(make("n", "2026-12-30", "15:00", { payAtVisitAt: undefined })), "con una API anterior, como antes");

console.log("Las cifras que cuentan");
for (const text of ["0", "42", "74 %", "$1.250", "$146,50", "1,4", "12.345.678", "38 MB"]) {
  const figure = parseFigure(text);
  ok(figure !== null && writeFigure(figure, figure.value) === text, `«${text}» termina igual`, figure);
}
ok(writeFigure(parseFigure("$1.250")!, 999.6) === "$1.000" && writeFigure(parseFigure("$1.250")!, 12.2) === "$12", "y a mitad del conteo conserva su forma");
ok(["mié 2", "—", "4 de 6", "hace 5 min", "1.5", ""].every((text) => parseFigure(text) === null), "una fecha o una frase no cuentan");

if (failures > 0) {
  console.log(`\n${failures} comprobación(es) fallaron.`);
  process.exit(1);
}
console.log("\nTodo bien.");
