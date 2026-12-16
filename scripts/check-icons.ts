/**
 * Íconos (2026-12-15, de Lucide a Iconoir): `npm run check:icons`.
 *
 * Todo el sistema importa los íconos de src/components/icons, donde se elige el dibujo de cada uno. Falla si un
 * archivo importa de "lucide-react" (los componentes nuevos de shadcn lo traen por defecto: hay que cambiar el
 * import) o de "iconoir-react" fuera de esa carpeta, y si lucide-react vuelve al package.json.
 *
 * Sin dependencias: Node ejecuta el .ts directamente.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const ICONS_DIR = join(ROOT, "src/components/icons");

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walk(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });

const problems: string[] = [];
let files = 0;
for (const file of walk(join(ROOT, "src"))) {
  const source = readFileSync(file, "utf8");
  const name = relative(ROOT, file);
  if (/from\s+["']lucide-react["']/.test(source)) {
    problems.push(`${name}: importa de "lucide-react"; usa "@/components/icons".`);
  }
  if (!file.startsWith(ICONS_DIR) && /from\s+["']iconoir-react(\/[a-z]+)?["']/.test(source)) {
    problems.push(`${name}: importa de "iconoir-react"; usa "@/components/icons" (ahí se elige el dibujo).`);
  }
  if (source.includes('from "@/components/icons"')) files++;
}

const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as Record<string, Record<string, string> | undefined>;
for (const field of ["dependencies", "devDependencies"]) {
  if (pkg[field]?.["lucide-react"]) problems.push(`package.json: lucide-react sigue en ${field}.`);
}
if (!pkg.dependencies?.["iconoir-react"]) problems.push("package.json: falta iconoir-react.");

if (problems.length > 0) {
  console.error(`✗ Íconos: ${problems.length} problema(s)`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}
console.log(`✓ Íconos: ${files} archivos los toman de src/components/icons; ninguno de Lucide ni de Iconoir directo.`);
