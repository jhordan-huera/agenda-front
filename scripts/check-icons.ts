/**
 * Íconos (2026-12-16, de Iconoir a Material Symbols Rounded 400): `npm run check:icons`.
 *
 * Todo el sistema importa los íconos de src/components/icons. Los dibujos están en la carpeta material (un archivo
 * por dibujo), que escribe `npm run icons` a partir de names.ts. Falla si:
 * - un archivo importa de "lucide-react" o de "iconoir-react" (los componentes nuevos de shadcn traen Lucide por
 *   defecto: hay que cambiar el import), o alguno de los dos vuelve al package.json;
 * - la carpeta material no es lo que escribiría `npm run icons` (se editó a mano o se cambió names.ts sin volver a
 *   generarla);
 * - falta el package.json de src/components/icons con «sideEffects»: false (sin él, todos los íconos van en la carga
 *   inicial de la app).
 *
 * Sin dependencias: Node ejecuta el .ts directamente.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { MATERIAL_DIR, materialIconFiles } from "./icons.ts";

const ROOT = new URL("..", import.meta.url).pathname;

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walk(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });

const OLD_LIBRARIES = ["lucide-react", "iconoir-react"];

const problems: string[] = [];
let files = 0;
for (const file of walk(join(ROOT, "src"))) {
  const source = readFileSync(file, "utf8");
  const name = relative(ROOT, file);
  for (const library of OLD_LIBRARIES) {
    if (new RegExp(`from\\s+["']${library}(/[a-z]+)?["']`).test(source)) {
      problems.push(`${name}: importa de "${library}"; usa "@/components/icons".`);
    }
  }
  if (source.includes('from "@/components/icons"')) files++;
}

const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as Record<string, Record<string, string> | undefined>;
for (const field of ["dependencies", "devDependencies"]) {
  for (const library of OLD_LIBRARIES) {
    if (pkg[field]?.[library]) problems.push(`package.json: ${library} sigue en ${field}.`);
  }
}

const expected = materialIconFiles();
const written = existsSync(MATERIAL_DIR) ? readdirSync(MATERIAL_DIR) : [];
const stale = [
  ...[...expected].filter(([name, source]) => !written.includes(name) || readFileSync(new URL(name, MATERIAL_DIR), "utf8") !== source).map(([name]) => name),
  ...written.filter((name) => !expected.has(name)),
];
if (stale.length > 0) {
  problems.push(`src/components/icons/material no está al día (${stale.slice(0, 5).join(", ")}${stale.length > 5 ? "…" : ""}): corre \`npm run icons\`.`);
}

const iconsPackage = join(ROOT, "src/components/icons/package.json");
if (!existsSync(iconsPackage) || JSON.parse(readFileSync(iconsPackage, "utf8")).sideEffects !== false) {
  problems.push("src/components/icons/package.json: falta «sideEffects»: false; sin él, todos los íconos van en la carga inicial.");
}

if (problems.length > 0) {
  console.error(`✗ Íconos: ${problems.length} problema(s)`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}
console.log(`✓ Íconos: ${files} archivos los toman de src/components/icons; Material Symbols al día, nada de Lucide ni de Iconoir.`);
