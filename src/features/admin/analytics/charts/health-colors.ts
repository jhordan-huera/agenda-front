import type { HealthGroup } from "@/types";

/**
 * Los tres colores de la salud en las gráficas de la analítica (spec 057), fijos: ya significan algo (sano, en riesgo,
 * crítico) y van siempre con su nombre al lado. Los tonos de las insignias (HEALTH_TONES), con 3:1 o más sobre la
 * tarjeta en claro y en oscuro en todas las paletas (lo comprueba `npm run check:contrast`, por eso va sin imports).
 */
export const HEALTH_COLORS: Record<"light" | "dark", Record<HealthGroup, string>> = {
  light: { healthy: "#059669", risk: "#d97706", critical: "#e11d48" },
  dark: { healthy: "#34d399", risk: "#fbbf24", critical: "#fb7185" },
};
