/**
 * Página de reservas «Cabecera de marca» (spec 055): `npm run check:booking-page`.
 *
 * - findNextFreeSlot: la próxima hora libre de un servicio es la primera que muestra el paso «Fecha y hora» (CE-002),
 *   con las mismas reglas: el horario, la anticipación mínima y la máxima, los bloqueos (de la agenda y de todo el
 *   negocio), las citas ocupadas y varias agendas («el primero disponible»).
 * - describeNextFreeSlot: hoy, mañana, los próximos 6 días y más adelante, sola o dentro de una frase.
 * - isRedundantDescription: la descripción que sólo repite el nombre del servicio.
 * - expectsPayment (spec 056): cuándo se ve el círculo «Pago» desde el inicio (se cobra y alguna agenda posible
 *   recibe transferencias), también con el precio oculto, el recargo a domicilio y una página guardada de antes.
 *
 * El «hoy» de las pruebas es fijo (miércoles 2 de diciembre de 2026, 10:15): no dependen del día en que se corren.
 * Node ejecuta los .ts directamente; el gancho de abajo resuelve el alias `@/` y los imports sin extensión de src/
 * como lo hace Vite. Sale con código 1 si algo falla.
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

const { describeNextFreeSlot, findNextFreeSlot, isRedundantDescription } = await import(
  "../src/features/booking/next-free-slot.ts"
);
const { expectsPayment } = await import("../src/features/booking/payment-expectation.ts");
const { getAvailableSlotsForAny } = await import("../src/lib/availability.ts");
const { addDaysISO, getDayOfWeek } = await import("../src/lib/time.ts");

type Context = Parameters<typeof findNextFreeSlot>[0];

let failures = 0;
const ok = (cond: unknown, label: string, extra?: unknown) => {
  if (cond) console.log("  ✓", label);
  else {
    failures++;
    console.log("  ✗", label, extra === undefined ? "" : JSON.stringify(extra).slice(0, 600));
  }
};

const TODAY = "2026-12-02";
const day = (offset: number) => addDaysISO(TODAY, offset);
const ANA = "agenda-ana";
const BRUNO = "agenda-bruno";

/** El horario de una agenda: los días de la semana que se indiquen (todos, si no), de `start` a `end`. */
const schedule = (professionalId: string, start: string, end: string, days = [0, 1, 2, 3, 4, 5, 6]) =>
  [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
    id: `${professionalId}-${dayOfWeek}`,
    businessId: "negocio",
    professionalId,
    dayOfWeek,
    isActive: days.includes(dayOfWeek),
    intervals: [{ start, end }],
  }));

const context = (patch: Partial<Context> = {}): Context =>
  ({
    schedules: schedule(ANA, "09:00", "18:00"),
    busySlots: [],
    blockedTimes: [],
    settings: { alignSlotsToDuration: true, slotIntervalMinutes: 30, minNoticeHours: 2, maxAdvanceDays: 30 },
    now: { date: TODAY, minutes: 10 * 60 + 15 },
    ...patch,
  }) as Context;

/** La primera hora que muestra el paso «Fecha y hora»: el primer día con horas y su primera hora (como el hook). */
function firstShownInDateTimeStep(ctx: Context, durationMinutes: number, ids: string[]) {
  for (let offset = 0; offset <= ctx.settings.maxAdvanceDays; offset++) {
    const [time] = getAvailableSlotsForAny(day(offset), durationMinutes, ctx, ids);
    if (time) return { date: day(offset), time };
  }
  return null;
}

const blockAllDay = (professionalId: string | null, startDate: string, endDate = startDate) => ({
  professionalId,
  startDate,
  endDate,
  allDay: true,
  startTime: null,
  endTime: null,
});

console.log("findNextFreeSlot: la próxima hora libre, con las reglas del paso «Fecha y hora»");
const cases: { label: string; ctx: Context; duration?: number; ids?: string[]; expected: { date: string; time: string } | null }[] = [
  {
    label: "hoy, con 2 horas de anticipación desde las 10:15: las 13:00",
    ctx: context(),
    expected: { date: TODAY, time: "13:00" },
  },
  {
    label: "sin anticipación mínima: las 11:00 (la cuadrícula de 1 hora desde las 09:00)",
    ctx: context({ settings: { alignSlotsToDuration: true, slotIntervalMinutes: 30, minNoticeHours: 0, maxAdvanceDays: 30 } }),
    expected: { date: TODAY, time: "11:00" },
  },
  {
    label: "con una cita a las 13:00: las 14:00",
    ctx: context({ busySlots: [{ date: TODAY, startTime: "13:00", endTime: "14:00", professionalId: ANA }] }),
    expected: { date: TODAY, time: "14:00" },
  },
  {
    label: "con la cita de otra agenda a las 13:00: sigue a las 13:00",
    ctx: context({ busySlots: [{ date: TODAY, startTime: "13:00", endTime: "14:00", professionalId: BRUNO }] }),
    expected: { date: TODAY, time: "13:00" },
  },
  {
    label: "con hoy bloqueado en su agenda: mañana a las 09:00",
    ctx: context({ blockedTimes: [blockAllDay(ANA, TODAY)] }),
    expected: { date: day(1), time: "09:00" },
  },
  {
    label: "con un bloqueo de 13:00 a 15:30: las 16:00",
    ctx: context({
      blockedTimes: [{ professionalId: ANA, startDate: TODAY, endDate: TODAY, allDay: false, startTime: "13:00", endTime: "15:30" }],
    }),
    expected: { date: TODAY, time: "16:00" },
  },
  {
    label: "con hoy y mañana bloqueados para todo el negocio: pasado mañana a las 09:00",
    ctx: context({ blockedTimes: [blockAllDay(null, TODAY, day(1))] }),
    expected: { date: day(2), time: "09:00" },
  },
  {
    label: "a las 23:30, sin horas hoy: mañana a las 09:00",
    ctx: context({ now: { date: TODAY, minutes: 23 * 60 + 30 } }),
    expected: { date: day(1), time: "09:00" },
  },
  {
    label: "un servicio de 90 minutos con intervalo de 30: las 12:30 (la cuadrícula del intervalo)",
    ctx: context({ settings: { alignSlotsToDuration: false, slotIntervalMinutes: 30, minNoticeHours: 2, maxAdvanceDays: 30 } }),
    duration: 90,
    expected: { date: TODAY, time: "12:30" },
  },
  {
    label: "varias agendas, Ana bloqueada y Bruno de 15:00 a 17:00: hoy a las 15:00",
    ctx: context({
      schedules: [...schedule(ANA, "09:00", "18:00"), ...schedule(BRUNO, "15:00", "17:00")],
      blockedTimes: [blockAllDay(ANA, TODAY)],
    }),
    ids: [ANA, BRUNO],
    expected: { date: TODAY, time: "15:00" },
  },
  {
    label: "la misma página eligiendo sólo a Ana: mañana a las 09:00",
    ctx: context({
      schedules: [...schedule(ANA, "09:00", "18:00"), ...schedule(BRUNO, "15:00", "17:00")],
      blockedTimes: [blockAllDay(ANA, TODAY)],
    }),
    ids: [ANA],
    expected: { date: day(1), time: "09:00" },
  },
  {
    label: "atiende sólo en 3 días y se reserva hasta 2 días antes: ninguna",
    ctx: context({
      schedules: schedule(ANA, "09:00", "18:00", [getDayOfWeek(day(3))]),
      settings: { alignSlotsToDuration: true, slotIntervalMinutes: 30, minNoticeHours: 2, maxAdvanceDays: 2 },
    }),
    expected: null,
  },
  {
    label: "lo mismo, reservando hasta 3 días antes: ese día a las 09:00",
    ctx: context({
      schedules: schedule(ANA, "09:00", "18:00", [getDayOfWeek(day(3))]),
      settings: { alignSlotsToDuration: true, slotIntervalMinutes: 30, minNoticeHours: 2, maxAdvanceDays: 3 },
    }),
    expected: { date: day(3), time: "09:00" },
  },
  {
    label: "un servicio que no atiende nadie: ninguna",
    ctx: context(),
    ids: [],
    expected: null,
  },
];
for (const { label, ctx, duration = 60, ids = [ANA], expected } of cases) {
  const found = findNextFreeSlot(ctx, duration, ids);
  ok(JSON.stringify(found) === JSON.stringify(expected), label, found);
  ok(
    JSON.stringify(found) === JSON.stringify(firstShownInDateTimeStep(ctx, duration, ids)),
    "  y es la primera que muestra «Fecha y hora»",
    firstShownInDateTimeStep(ctx, duration, ids),
  );
}

console.log("describeNextFreeSlot: la próxima hora en palabras (hoy es miércoles 2 de diciembre)");
const texts: [string, string, string, string][] = [
  [TODAY, "17:30", "Hoy a las 17:30", "hoy a las 17:30"],
  [TODAY, "01:00", "Hoy a la 01:00", "hoy a la 01:00"],
  [day(1), "09:00", "Mañana, jueves 3, a las 09:00", "mañana, jueves 3, a las 09:00"],
  [day(2), "10:30", "Viernes 4 a las 10:30", "el viernes 4 a las 10:30"],
  [day(6), "09:00", "Martes 8 a las 09:00", "el martes 8 a las 09:00"],
  [day(7), "09:00", "Miércoles 9 de diciembre a las 09:00", "el miércoles 9 de diciembre a las 09:00"],
  [day(12), "09:00", "Lunes 14 de diciembre a las 09:00", "el lunes 14 de diciembre a las 09:00"],
  [day(33), "15:00", "Lunes 4 de enero a las 15:00", "el lunes 4 de enero a las 15:00"],
];
for (const [date, time, alone, inSentence] of texts) {
  const shown = describeNextFreeSlot({ date, time }, TODAY);
  const sentence = describeNextFreeSlot({ date, time }, TODAY, true);
  ok(shown === alone, `«${alone}»`, shown);
  ok(sentence === inSentence, `«La próxima hora libre es ${inSentence}.»`, sentence);
}

console.log("isRedundantDescription: la descripción que repite el nombre no se muestra");
ok(isRedundantDescription("Terapia de pareja", "Terapia de pareja."), "con un punto al final: se repite");
ok(isRedundantDescription("Terapia de pareja", "  terapia  de PAREJA "), "con mayúsculas y espacios de más: se repite");
ok(isRedundantDescription("Evaluación inicial", "Evaluacion inicial"), "sin la tilde: se repite");
ok(!isRedundantDescription("Terapia de pareja", "Terapia de pareja, 2 personas por sesión"), "con algo más: se muestra");
ok(!isRedundantDescription("Terapia", ""), "vacía: nada que comparar");
ok(!isRedundantDescription("Terapia", " . "), "sólo puntos y espacios: nada que comparar");

console.log("expectsPayment: el círculo «Pago» desde el inicio (spec 056)");
type PaymentService = Parameters<typeof expectsPayment>[0];
const paid: PaymentService = { hasPrice: true, hasHomeVisitFee: false, modes: ["business"] };
const free: PaymentService = { hasPrice: false, hasHomeVisitFee: false, modes: ["business"] };
const freeWithHomeFee: PaymentService = { hasPrice: false, hasHomeVisitFee: true, modes: ["business", "home"] };
const onlyHome: PaymentService = { hasPrice: false, hasHomeVisitFee: true, modes: ["home"] };
const withAccounts = { acceptsTransfers: true };
const withoutAccounts = { acceptsTransfers: false };
ok(expectsPayment(paid, [withAccounts], null), "con precio y una agenda con cuentas: sí");
ok(!expectsPayment(free, [withAccounts], null), "sin precio: no");
ok(!expectsPayment(paid, [withoutAccounts], null), "con precio y una agenda sin cuentas: no");
ok(!expectsPayment(paid, [], null), "nadie atiende el servicio: no");
ok(expectsPayment(paid, [withoutAccounts, withAccounts], null), "«el primero disponible» con una agenda con cuentas y otra sin: sí");
ok(!expectsPayment(paid, [withoutAccounts, withoutAccounts], null), "«el primero disponible» sin cuentas en ninguna: no");
ok(expectsPayment(freeWithHomeFee, [withAccounts], "home"), "sin precio, con recargo y a domicilio: sí");
ok(!expectsPayment(freeWithHomeFee, [withAccounts], "business"), "sin precio, con recargo y en el local: no");
ok(!expectsPayment(freeWithHomeFee, [withAccounts], null), "sin precio, con recargo y el lugar sin elegir: aún no");
ok(expectsPayment(onlyHome, [withAccounts], null), "sin precio, con recargo y sólo a domicilio: sí, aunque no se haya elegido el lugar");
// Con el precio oculto la página recibe el precio en 0, pero `hasPrice` dice que se cobra.
const hidden = { ...paid, price: 0, showPrice: false } as PaymentService;
ok(expectsPayment(hidden, [withAccounts], null), "con el precio oculto: sí (lo dice `hasPrice`, sin el monto)");
// Una página guardada en la CDN de antes de la spec 056 no trae los sí/no: el círculo no se adelanta.
const old = { modes: ["business"] } as unknown as PaymentService;
ok(!expectsPayment(old, [{} as typeof withAccounts], null), "una página de antes, sin los sí/no: no (al confirmar manda la respuesta)");

if (failures > 0) {
  console.log(`\n${failures} comprobación(es) fallaron.`);
  process.exit(1);
}
console.log("\nTodo bien.");
