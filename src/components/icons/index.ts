/**
 * Los íconos de Agenda360: Material Symbols, estilo Rounded, peso 400 (desde 2026-12-16; antes, Iconoir y Lucide).
 *
 * Todo el sistema los importa de aquí (lo comprueba `npm run check:icons`). Cada nombre es el que ya usaba el código;
 * su dibujo se elige en ./names.ts y `npm run icons` escribe la carpeta ./material, un archivo por dibujo. Los logos de
 * las redes, que Material no tiene, están en ./custom.tsx.
 *
 * El package.json de esta carpeta («sideEffects»: false) le dice al compilador que cargar estos archivos no hace nada
 * más que definir los íconos: así cada pantalla descarga sólo los suyos. Sin él, los 200 irían en la carga inicial.
 *
 * Tamaño: 24 px; `className="size-4"` manda. `filled` muestra la versión rellena (si la tiene) y `bold` lo engrosa.
 */
export type { AppIcon, AppIconProps } from "./types";
export * from "./material";
export { Facebook, Instagram, Tiktok } from "./custom";
