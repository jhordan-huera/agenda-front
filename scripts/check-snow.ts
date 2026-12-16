/**
 * La nieve de fin de año (pedido del dueño, 2026-12-16): `npm run check:snow`.
 *
 * - Las fechas: del 1 de diciembre al 6 de enero, los dos incluidos, cualquier año.
 * - Los copos: cuántos y sus medidas; todos con el dibujo del copo, sin bolitas.
 * - Dónde sale: la portada, las páginas de especialidad, la de reservas y las de acceso (login, registro y recuperar
 *   la contraseña, desde el 2026-12-16); en ninguna otra pantalla.
 * - La pantalla de carga (index.html y FullPageLoader): public/theme-boot.js pone html.nieve en las mismas fechas,
 *   salvo con menos movimiento; los copos son sólo CSS y bajan sólo con transform.
 * - Que no pese: la animación sólo se importa con lazy() desde season-snow.tsx, no recibe clics, los lectores de
 *   pantalla no la leen y no sale si el aparato pide menos movimiento.
 *
 * Las páginas se leen como texto (Node no importa .tsx). Sale con código 1 si algo falla.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { FLAKE_SIZE, FLAKES_COMPUTER, FLAKES_PHONE, makeFlakes } from "../src/features/seasonal/flakes.ts";
import { isSnowSeason } from "../src/features/seasonal/season.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const SEASONAL = "src/features/seasonal";
let failures = 0;
const check = (ok: boolean, message: string) => {
  if (!ok) {
    failures++;
    console.error(`  ✗ ${message}`);
  }
};
const read = (file: string) => readFileSync(path.join(ROOT, file), "utf8");

// Las fechas, a la hora del aparato.
const at = (year: number, month: number, day: number, hour = 12, minute = 0) => new Date(year, month - 1, day, hour, minute);
const dates: [Date, boolean][] = [
  [at(2026, 11, 30, 23, 59), false],
  [at(2026, 12, 1, 0, 0), true],
  [at(2026, 12, 16), true],
  [at(2026, 12, 31, 23, 59), true],
  [at(2027, 1, 1, 0, 0), true],
  [at(2027, 1, 6, 23, 59), true],
  [at(2027, 1, 7, 0, 0), false],
  [at(2027, 6, 15), false],
  [at(2028, 2, 29), false],
  [at(2030, 12, 1), true],
  [at(2031, 1, 6), true],
];
for (const [date, expected] of dates) {
  check(isSnowSeason(date) === expected, `${date.toDateString()}: ${expected ? "debía" : "no debía"} nevar`);
}
for (const year of [2027, 2028]) {
  let days = 0;
  for (let date = at(year, 1, 1); date.getFullYear() === year; date.setDate(date.getDate() + 1)) if (isSnowSeason(date)) days++;
  check(days === 37, `${year}: nieva ${days} días y debían ser 37 (6 de enero y 31 de diciembre)`);
}

// Los copos.
check(FLAKES_PHONE === 40 && FLAKES_COMPUTER === 70, "los copos son 40 en el celular y 70 en el computador");
for (const count of [FLAKES_PHONE, FLAKES_COMPUTER]) {
  const flakes = makeFlakes(count);
  check(flakes.length === count, `makeFlakes(${count}) da ${flakes.length} copos`);
  for (const flake of flakes) {
    check(flake.size >= FLAKE_SIZE[0] && flake.size <= FLAKE_SIZE[1], `un copo mide ${flake.size} px`);
    check(flake.left >= 0 && flake.left <= 100, `un copo cae fuera de la pantalla (${flake.left} %)`);
    check(flake.duration >= 9 && flake.duration <= 18, `un copo tarda ${flake.duration} s`);
    check(flake.delay <= 0 && flake.delay >= -flake.duration, `un copo empieza con ${flake.delay} s`);
    check(Math.abs(flake.sway) <= 24, `un copo se mece ${flake.sway} px`);
  }
}
const ends = makeFlakes(2, () => 0).concat(makeFlakes(2, () => 0.999999));
check(
  ends.every((flake) => flake.size >= FLAKE_SIZE[0] && flake.size <= FLAKE_SIZE[1] && flake.opacity >= 0.65 && flake.opacity <= 0.95),
  "los extremos del azar dan copos válidos",
);

// Dónde sale.
const walk = (dir: string): string[] =>
  readdirSync(path.join(ROOT, dir)).flatMap((name) => {
    const rel = path.join(dir, name);
    if (statSync(path.join(ROOT, rel)).isDirectory()) return walk(rel);
    return /\.(ts|tsx)$/.test(name) ? [rel] : [];
  });
const WITH_SNOW = ["src/pages/landing-page.tsx", "src/pages/specialty-page.tsx", "src/pages/booking-page.tsx", "src/components/layout/auth-layout.tsx"];
const files = walk("src");
for (const file of WITH_SNOW) {
  const source = read(file);
  check(source.split("<SeasonSnow />").length === 2, `${file}: falta la nieve (<SeasonSnow /> una vez)`);
  check(source.includes('from "@/features/seasonal"'), `${file}: la nieve se importa de "@/features/seasonal"`);
}
for (const file of files) {
  if (WITH_SNOW.includes(file) || file.startsWith(SEASONAL)) continue;
  check(!read(file).includes("SeasonSnow"), `${file}: la nieve sólo va en la portada, las especialidades, la reserva y el acceso`);
}

// Que no pese ni estorbe.
for (const file of files) {
  if (file === `${SEASONAL}/season-snow.tsx`) continue;
  check(!/["'](\.\/|@\/features\/seasonal\/)snowfall["']/.test(read(file)), `${file}: importa la animación; sólo la carga season-snow.tsx`);
}
const snowSource = read(`${SEASONAL}/season-snow.tsx`);
check(/lazy\(\(\) => import\("\.\/snowfall"\)\)/.test(snowSource), "season-snow.tsx carga la animación con lazy()");
check(snowSource.includes("isSnowSeason(new Date())"), "season-snow.tsx mira la fecha del aparato");
check(snowSource.includes("prefers-reduced-motion: reduce"), "season-snow.tsx no la muestra si el aparato pide menos movimiento");
check(read(`${SEASONAL}/index.ts`).includes("season-snow") && !read(`${SEASONAL}/index.ts`).includes("./snowfall"), "index.ts no exporta la animación");
check(read(`${SEASONAL}/snowfall.tsx`).includes('className="snowfall" aria-hidden'), "la nieve no la leen los lectores de pantalla");
const css = read(`${SEASONAL}/snowfall.css`);
check(/\.snowfall \{[^}]*pointer-events: none;/.test(css), "la nieve no recibe clics");
check(/prefers-reduced-motion: reduce\)\s*\{\s*\.snowfall \{\s*display: none;/.test(css), "el CSS la esconde con menos movimiento");
const animated = [...css.matchAll(/@keyframes snowfall \{([\s\S]*?)\n\}/g)].map((match) => match[1]).join("");
check(animated !== "" && [...animated.matchAll(/^\s+([a-z-]+):/gm)].every((match) => match[1] === "transform"), "la animación sólo mueve transform");

// La pantalla de carga: theme-boot.js corre con la fecha y el «menos movimiento» de prueba.
const bootScript = read("public/theme-boot.js");
const bootSnow = (date: Date, reduceMotion = false) => {
  const classes = new Set<string>();
  const FixedDate = class extends Date {
    constructor(...args: []) {
      super(...(args.length ? args : [date.getTime()]) as [number]);
    }
  };
  const matchMedia = (query: string) => ({ matches: reduceMotion && query.includes("reduce") });
  vm.runInNewContext(bootScript, {
    Date: FixedDate,
    window: { matchMedia },
    matchMedia,
    localStorage: { getItem: () => null },
    location: { pathname: "/" },
    document: { documentElement: { classList: { add: (name: string) => classes.add(name) } }, querySelector: () => null },
  });
  return classes.has("nieve");
};
for (const [date, expected] of dates) {
  check(bootSnow(date) === expected, `theme-boot.js, ${date.toDateString()}: la pantalla de carga ${expected ? "debía" : "no debía"} tener nieve`);
}
check(!bootSnow(at(2026, 12, 16), true), "theme-boot.js: sin nieve en la pantalla de carga si el aparato pide menos movimiento");
const indexHtml = read("index.html");
check(indexHtml.includes('<div class="boot-loader boot-snow"'), "index.html: la pantalla de carga lleva la clase boot-snow");
check(/html\.nieve \.boot-snow::before,\s*html\.nieve \.boot-snow::after \{[^}]*pointer-events: none;/.test(indexHtml), "index.html: los copos de la carga no reciben clics");
const bootFrames = [...indexHtml.matchAll(/@keyframes boot-snow[a-z-]* \{([\s\S]*?)\n {6}\}/g)].map((match) => match[1]).join("");
check(bootFrames !== "" && [...bootFrames.matchAll(/^\s+([a-z-]+):/gm)].every((match) => match[1] === "transform"), "index.html: los copos de la carga sólo se mueven con transform");
check(/prefers-reduced-motion: reduce\) \{\s*html\.nieve \.boot-snow::before/.test(indexHtml), "index.html: sin copos en la carga con menos movimiento");
check(/className="boot-snow /.test(read("src/components/shared/full-page-loader.tsx")), "FullPageLoader lleva la clase boot-snow");

if (failures > 0) {
  console.error(`✗ Nieve: ${failures} problema(s)`);
  process.exit(1);
}
console.log(`✓ Nieve: del 1 de diciembre al 6 de enero (37 días al año), ${FLAKES_PHONE}/${FLAKES_COMPUTER} copos, en ${WITH_SNOW.length} páginas (cargada aparte) y en la pantalla de carga.`);
