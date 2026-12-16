/**
 * Direcciones sin datos de nadie, para lo que sale de la web hacia otros servicios.
 *
 * - La analítica (Vercel Analytics y Speed Insights): los identificadores de la ruta (clientes, negocios,
 *   formatos) se cambian por "[id]", los tokens de los enlaces privados por "[token]" y se quitan los
 *   parámetros. "/dashboard/clients/0b6e…?tab=historia" → "/dashboard/clients/[id]"; "/pago/9f3c…" →
 *   "/pago/[token]".
 * - Speed Insights recibe además el nombre de la pantalla (screenName): la ruta del router, que no lleva datos.
 * - Los avisos de errores a Sentry (spec 044) limpian más: ver error-report-rules.ts.
 */

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
/** Tokens de los enlaces privados (el de pago, /pago/<32 hex>): quien los tiene entra sin sesión. */
const TOKEN = /\b[0-9a-f]{16,}\b/gi;
/** El enlace para crear otra contraseña del paciente (spec 052) no es hexadecimal: se tapa por su ruta. */
const PATIENT_RESET = /^\/mi-tarjeta\/clave\/[^/]+/;
/** El de la agenda en el calendario del profesional (spec 062), tampoco. */
const CALENDAR_FEED = /^\/calendario\/[^/]+/;

/** La página para la analítica (ver arriba). */
export const anonymizePath = (pathname: string) =>
  pathname
    .replace(PATIENT_RESET, "/mi-tarjeta/clave/[token]")
    .replace(CALENDAR_FEED, "/calendario/[token]")
    .replace(UUID, "[id]")
    .replace(TOKEN, "[token]");

/** La dirección entera para la analítica: la página limpia, sin parámetros ni `#`. */
export function anonymizeUrl(value: string): string {
  const url = new URL(value);
  url.pathname = anonymizePath(url.pathname);
  url.search = "";
  url.hash = "";
  return url.toString();
}

/**
 * El nombre de la pantalla para Speed Insights: la ruta del router con sus partes variables entre corchetes
 * ("/dashboard/clients/[id]", "/book/[username]"). Así su pestaña «Routes» muestra la nota de cada pantalla en vez de
 * «Unknown» (2026-12-15). Sin pantalla, undefined: null apagaría Speed Insights.
 */
export function screenName(matches: readonly { route: { path?: string } }[]): string | undefined {
  let name = "";
  for (const { route } of matches) {
    if (!route.path) continue;
    name = route.path.startsWith("/") ? route.path : `${name.replace(/\/$/, "")}/${route.path}`;
  }
  return name ? name.replace(/:(\w+)/g, "[$1]") : undefined;
}
