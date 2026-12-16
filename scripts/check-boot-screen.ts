/**
 * La pantalla de carga se abre como una puerta (pedido del dueño, 2026-12-16): `npm run check:boot-screen`.
 *
 * - src/app/boot-screen.ts, con una página de mentira: no abre mientras la app no pintó nada o sólo muestra
 *   FullPageLoader (o el esqueleto de la reserva); abre cuando ya está la página; si la pantalla no se alcanzó a ver,
 *   la quita sin abrirla; la quita al terminar de abrirse o, si no llega ese aviso, poco después; a los 10 s abre igual.
 *   Se abre con los colores con que salió (los del panel), aunque la app los quite antes (bug del 2026-12-16).
 * - index.html: la pantalla va fuera de #root, con dos hojas iguales (la derecha oculta a los lectores de pantalla),
 *   encima de todo, sin recibir clics al abrirse, animada sólo con transform y opacity, y sin puerta con menos
 *   movimiento.
 * - Quién la usa: main.tsx la abre después de pintar, y FullPageLoader y el esqueleto de la reserva la esperan.
 *
 * Sale con código 1 si algo falla.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
let failures = 0;
const check = (ok: boolean, message: string) => {
  if (!ok) {
    failures++;
    console.error(`  ✗ ${message}`);
  }
};
const read = (file: string) => readFileSync(path.join(ROOT, file), "utf8");

// Una página de mentira: sólo lo que usa boot-screen.ts.
interface FakeDoor {
  computed: Map<string, string>;
  inline: Map<string, string>;
}
interface FakeScreen {
  doors: FakeDoor[];
  opacity: number;
  removed: boolean;
  classes: Set<string>;
  attributes: Map<string, string>;
  end: (animationName: string) => void;
}
let now = 0;
let timers: { id: number; at: number; run: () => void }[] = [];
let nextTimer = 1;
let screen: FakeScreen | null = null;
let observers: { callback: () => void; connected: boolean }[] = [];
const page = { painted: false, loader: false };

const fakeRoot = {
  get firstElementChild() {
    return page.painted ? {} : null;
  },
  querySelector: (selector: string) => (selector === "[data-page-loader]" && page.loader ? {} : null),
};
/** Los colores del panel (azul de prueba), como los deja theme-boot.js con html.brand-boot. */
const PANEL_COLORS = { "--boot-ink": "#1d4ed8", "--boot-paper": "#ffffff", "--boot-highlight": "#dbeafe", "--boot-soft": "#93c5fd" };
const makeDoor = (): FakeDoor => {
  const door: FakeDoor = { computed: new Map(Object.entries(PANEL_COLORS)), inline: new Map() };
  return Object.assign(door, { style: { setProperty: (name: string, value: string) => door.inline.set(name, value) } });
};
const makeScreen = (opacity: number): FakeScreen => {
  const listeners: ((event: { animationName: string }) => void)[] = [];
  const fake: FakeScreen = {
    doors: [makeDoor(), makeDoor()],
    opacity,
    removed: false,
    classes: new Set(["boot-screen"]),
    attributes: new Map([["role", "status"]]),
    end: (animationName) => listeners.forEach((listener) => listener({ animationName })),
  };
  return Object.assign(fake, {
    classList: { add: (name: string) => fake.classes.add(name) },
    querySelectorAll: (selector: string) => (selector === ".boot-door" ? fake.doors : []),
    removeAttribute: (name: string) => fake.attributes.delete(name),
    setAttribute: (name: string, value: string) => fake.attributes.set(name, value),
    addEventListener: (_type: string, listener: (event: { animationName: string }) => void) => listeners.push(listener),
    remove: () => {
      fake.removed = true;
    },
  });
};
Object.assign(globalThis, {
  window: {
    setTimeout: (run: () => void, ms: number) => {
      const id = nextTimer++;
      timers.push({ id, at: now + ms, run });
      return id;
    },
    clearTimeout: (id: number) => {
      timers = timers.filter((timer) => timer.id !== id);
    },
  },
  document: { getElementById: (id: string) => (id === "boot-screen" ? screen : null) },
  getComputedStyle: (element: Partial<FakeScreen & FakeDoor>) => ({
    opacity: String(element.opacity ?? 1),
    getPropertyValue: (name: string) => (element.inline?.get(name) ?? element.computed?.get(name) ?? ""),
  }),
  MutationObserver: class {
    entry: { callback: () => void; connected: boolean };
    constructor(callback: () => void) {
      this.entry = { callback, connected: false };
      observers.push(this.entry);
    }
    observe() {
      this.entry.connected = true;
    }
    disconnect() {
      this.entry.connected = false;
    }
  },
});
const { openBootScreenWhenReady, SCREEN_COLORS } = await import("../src/app/boot-screen.ts");

const start = (opacity = 1, painted = false, loader = false) => {
  now = 0;
  timers = [];
  observers = [];
  Object.assign(page, { painted, loader });
  screen = makeScreen(opacity);
  openBootScreenWhenReady(fakeRoot as unknown as HTMLElement);
  return screen;
};
/** La app cambia la página: avisa a los observadores conectados, como hace el navegador. */
const render = (painted: boolean, loader: boolean) => {
  Object.assign(page, { painted, loader });
  for (const observer of observers) if (observer.connected) observer.callback();
};
const wait = (ms: number) => {
  now += ms;
  for (const timer of timers.filter((t) => t.at <= now)) {
    timers = timers.filter((t) => t !== timer);
    timer.run();
  }
};
const isOpen = (fake: FakeScreen) => fake.classes.has("is-open");

{
  const fake = start();
  check(!isOpen(fake) && !fake.removed, "con la app sin pintar, la puerta sigue cerrada");
  render(true, true);
  check(!isOpen(fake), "con FullPageLoader (data-page-loader) debajo, la puerta sigue cerrada");
  render(true, false);
  check(isOpen(fake) && !fake.removed, "con la página ya pintada, la puerta se abre");
  check(!fake.attributes.has("role") && fake.attributes.get("aria-hidden") === "true", "al abrirse deja de anunciarse como «Cargando»");
  check(observers.every((observer) => !observer.connected), "al abrirse deja de mirar la página");
  fake.end("boot-door-left");
  fake.end("boot-dot");
  check(!fake.removed, "no se quita con el fin de otra animación (la hoja izquierda, los puntos)");
  fake.end("boot-door-right");
  check(fake.removed, "se quita cuando la hoja derecha termina de abrirse");
  wait(20_000);
  check(timers.length === 0, "no deja temporizadores colgando");
}
{
  // La app quita los colores del panel (dropBootColors) antes de que la puerta se abra: el CSS vuelve al naranja.
  const fake = start();
  for (const door of fake.doors) door.computed = new Map(SCREEN_COLORS.map((name) => [name, "#c2410c"]));
  render(true, false);
  check(isOpen(fake), "con colores del panel, la puerta se abre igual");
  check(
    fake.doors.every((door) => SCREEN_COLORS.every((name) => door.inline.get(name) === PANEL_COLORS[name])),
    "la puerta se abre con los colores con que salió (los del panel), aunque la app los quite antes",
  );
}
{
  const fake = start(0.2, true);
  check(fake.removed && !isOpen(fake), "si la app llegó antes de que se viera la pantalla, se quita sin abrirse");
}
{
  const fake = start(1, true);
  check(isOpen(fake), "si la página ya estaba al arrancar, se abre enseguida");
  wait(1_499);
  check(!fake.removed, "no se quita antes de que termine de abrirse");
  wait(1);
  check(fake.removed, "si no llega el fin de la animación, se quita a los 1,5 s");
}
{
  const fake = start(1, true);
  fake.end("boot-out");
  check(fake.removed, "con menos movimiento se quita al terminar de desvanecerse");
}
{
  const fake = start(1, true, true);
  wait(9_999);
  check(!isOpen(fake), "espera a la página hasta 10 s");
  wait(1);
  check(isOpen(fake), "a los 10 s se abre igual");
}
{
  screen = null;
  observers = [];
  let threw = false;
  try {
    openBootScreenWhenReady(fakeRoot as unknown as HTMLElement);
  } catch {
    threw = true;
  }
  check(!threw && observers.length === 0, "sin pantalla de carga (ya quitada) no hace nada");
}

// index.html.
const html = read("index.html");
check(html.includes('<div id="root"></div>'), "index.html: #root empieza vacío (la pantalla de carga va fuera, encima)");
const door = (side: "left" | "right", extra: string) =>
  new RegExp(`<div class="boot-loader boot-snow boot-door boot-door-${side}"${extra}>([\\s\\S]*?)\\n {6}</div>`).exec(html)?.[1];
const left = door("left", "");
const right = door("right", ' aria-hidden="true"');
check(Boolean(left?.includes("boot-logo")), "index.html: falta la hoja izquierda con el logotipo");
check(left === right, "index.html: las dos hojas tienen que ser iguales (si no, se ve la unión)");
check(/<div id="boot-screen" class="boot-screen" role="status" aria-label="Cargando">/.test(html), "index.html: #boot-screen se anuncia como «Cargando»");
const block = (selector: string) => new RegExp(`\\n {6}${selector.replace(/[.*]/g, "\\$&")} \\{([^}]*)\\}`).exec(html)?.[1] ?? "";
const zIndex = Number(/z-index: (\d+);/.exec(block(".boot-screen"))?.[1] ?? 0);
check(zIndex >= 100, `index.html: la pantalla de carga va encima de todo (z-index ${zIndex}, los diálogos van en 50)`);
check(block(".boot-screen").includes("perspective:"), "index.html: las hojas giran con perspectiva");
check(block(".boot-screen.is-open").includes("pointer-events: none;"), "index.html: al abrirse no recibe clics");
for (const name of ["boot-door-left", "boot-door-right", "boot-out"]) {
  const frames = new RegExp(`@keyframes ${name} \\{([\\s\\S]*?)\\n {6}\\}`).exec(html)?.[1] ?? "";
  const properties = [...frames.matchAll(/^\s+([a-z-]+):/gm)].map((match) => match[1]);
  check(properties.length > 0 && properties.every((p) => p === "transform" || p === "opacity"), `index.html: @keyframes ${name} sólo anima transform y opacity`);
}
const seconds = Number(/\.boot-screen\.is-open \.boot-door-right \{\s*animation: boot-door-right ([\d.]+)s/.exec(html)?.[1] ?? NaN);
check(seconds > 0 && seconds * 1000 < 1_500, `index.html: la puerta tarda ${seconds} s y boot-screen.ts la quita a los 1,5 s si no avisa`);
check(
  /prefers-reduced-motion: reduce\) \{[^@]*\.boot-screen\.is-open \{\s*animation: boot-out[^}]*\}\s*\.boot-screen\.is-open \.boot-door \{\s*animation: none;/.test(html),
  "index.html: con menos movimiento no hay puerta, sólo se desvanece",
);

// Los colores de la pantalla: los mismos nombres en index.html, en theme-boot.js y en boot-screen.ts.
const loaderVars = [...block(".boot-loader").matchAll(/(--boot-[a-z]+):/g)].map((match) => match[1]);
check(loaderVars.join() === SCREEN_COLORS.join(), `index.html: .boot-loader define ${loaderVars.join(", ")} y boot-screen.ts fija ${SCREEN_COLORS.join(", ")}`);
const themeBootVars = [...read("public/theme-boot.js").matchAll(/"(?:; )?(--boot-[a-z]+): "/g)].map((match) => match[1]);
check(themeBootVars.join() === SCREEN_COLORS.join(), `public/theme-boot.js pone ${themeBootVars.join(", ")} y boot-screen.ts fija ${SCREEN_COLORS.join(", ")}`);

// Quién la usa.
check(/\.render\([\s\S]*\);\s*\/\/[^\n]*\n\s*openBootScreenWhenReady\(rootElement\);/.test(read("src/main.tsx")), "main.tsx abre la puerta después de pintar la app");
check(/role="status" data-page-loader>/.test(read("src/components/shared/full-page-loader.tsx")), "FullPageLoader lleva data-page-loader");
check(/aria-label="Cargando" data-page-loader>/.test(read("src/pages/booking-page.tsx")), "el esqueleto de la reserva lleva data-page-loader");

if (failures > 0) {
  console.error(`✗ Pantalla de carga: ${failures} problema(s)`);
  process.exit(1);
}
console.log(
  "✓ Pantalla de carga: se abre como puerta sobre la página ya pintada y con los colores con que salió; se quita sola y sin puerta si no se vio o con menos movimiento.",
);
