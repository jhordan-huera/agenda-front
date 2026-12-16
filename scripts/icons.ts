/**
 * Escribe src/components/icons/material (un archivo por dibujo) con los dibujos de Material Symbols (Rounded, peso 400) que pide
 * src/components/icons/names.ts: `npm run icons`. Los dibujos salen de @iconify-json/material-symbols (sólo para esto:
 * no va en la app) y quedan en el código como componentes, así la app no descarga una fuente de íconos y sólo lleva
 * los que usa. `npm run check:icons` comprueba que lo escrito sigue al día.
 *
 * Sin dependencias en la app: Node ejecuta el .ts directamente.
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { FILLED_ICONS, MATERIAL_ICONS } from "../src/components/icons/names.ts";

interface IconData {
  body: string;
  width?: number;
  height?: number;
}
interface IconSet {
  icons: Record<string, IconData>;
  aliases?: Record<string, { parent: string; hFlip?: boolean; vFlip?: boolean; rotate?: number }>;
  width?: number;
  height?: number;
}

const require = createRequire(import.meta.url);
const SET = require("@iconify-json/material-symbols/icons.json") as IconSet;
const VERSION = (require("@iconify-json/material-symbols/package.json") as { version: string }).version;

export const MATERIAL_DIR = new URL("../src/components/icons/material/", import.meta.url);

/** El dibujo de un nombre de Material, siguiendo sus alias. Un alias girado o volteado no se usa: se avisa. */
function find(name: string): IconData | null {
  if (SET.icons[name]) return SET.icons[name];
  const alias = SET.aliases?.[name];
  if (!alias) return null;
  if (alias.hFlip || alias.vFlip || alias.rotate) throw new Error(`${name} es un alias girado o volteado: elige otro dibujo.`);
  return find(alias.parent);
}

/** El dibujo como JSX: Material sólo usa <path d> en el color del texto (lo pone el <svg>). */
function jsx(name: string): string {
  const icon = find(name)!;
  if ((icon.width ?? SET.width ?? 16) !== 24 || (icon.height ?? SET.height ?? 16) !== 24) throw new Error(`${name} no mide 24 × 24.`);
  const paths = [...icon.body.matchAll(/<path( fill="currentColor")? d="([^"]+)"\/>/g)];
  if (paths.map((path) => path[0]).join("") !== icon.body) throw new Error(`${name}: el dibujo trae algo más que <path d>.`);
  const elements = paths.map((path) => `<path d="${path[2]}" />`);
  return elements.length === 1 ? elements[0] : `<>${elements.join("")}</>`;
}

/** La primera línea de cada archivo escrito. */
const HEADER = `// Generado por \`npm run icons\` (scripts/icons.ts): Material Symbols Rounded 400 de @iconify-json/material-symbols ${VERSION} (Google, licencia Apache 2.0). No se edita a mano.`;

/**
 * Los archivos de src/components/icons/material: uno por dibujo y un index.ts que lo exporta con cada nombre que lo
 * usa. Uno por dibujo, y no todos en un archivo, para que cada pantalla descargue sólo los suyos: el compilador reparte
 * los archivos entre las pantallas, pero no parte uno por dentro.
 */
export function materialIconFiles(): Map<string, string> {
  const byBase = new Map<string, string[]>();
  for (const [appName, base] of Object.entries(MATERIAL_ICONS)) byBase.set(base, [...(byBase.get(base) ?? []), appName]);
  const filled = new Set<string>(FILLED_ICONS);

  const files = new Map<string, string>();
  const exports: [string, string][] = [];
  for (const [base, appNames] of [...byBase].sort(([a], [b]) => a.localeCompare(b))) {
    const outline = [`${base}-outline-rounded`, `${base}-rounded`, `${base}-outline`, base].find((name) => find(name));
    if (!outline) throw new Error(`Material Symbols no tiene «${base}» (lo piden ${appNames.join(", ")}).`);
    const solid = outline.endsWith("-outline-rounded") && appNames.some((name) => filled.has(name)) ? `${base}-rounded` : null;
    const args = [`"${base.replaceAll("-", "_")}"`, jsx(outline), ...(solid && find(solid) ? [jsx(solid)] : [])];
    const component = base.replace(/(^|-)([a-z0-9])/g, (_, __, letter: string) => letter.toUpperCase());
    files.set(
      `${base}.tsx`,
      [HEADER, `import { materialIcon } from "../material-icon";`, "", `export const ${component} = /* @__PURE__ */ materialIcon(${args.join(", ")});`, ""].join("\n"),
    );
    for (const appName of appNames) {
      exports.push([appName, `export { ${component === appName ? component : `${component} as ${appName}`} } from "./${base}";`]);
    }
  }
  exports.sort(([a], [b]) => a.localeCompare(b));
  files.set("index.ts", [HEADER, "// Los nombres están en ../names.ts.", ...exports.map(([, line]) => line), ""].join("\n"));
  return files;
}

if (process.argv[1] && import.meta.filename === process.argv[1]) {
  const files = materialIconFiles();
  rmSync(MATERIAL_DIR, { recursive: true, force: true });
  mkdirSync(MATERIAL_DIR);
  for (const [name, source] of files) writeFileSync(new URL(name, MATERIAL_DIR), source);
  console.log(`Listo: ${Object.keys(MATERIAL_ICONS).length} íconos en ${files.size - 1} archivos de src/components/icons/material`);
}
