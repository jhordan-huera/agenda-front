import { createContext, useContext } from "react";
import { usePrefersReducedMotion } from "@/lib/chart-motion";

/**
 * El movimiento de la analítica (spec 066, historia 6; constitución 1.60.0): todo dura menos de un segundo, sólo pasa al
 * abrir una pestaña (y la franja cuenta al cargar y al cambiar de periodo), nunca al filtrar, buscar u ordenar, y nada
 * con «reducir movimiento». Las animaciones de CSS están en src/index.css (`analytics-…`); éstas son sus medidas, que
 * `check:analytics-view` compara con las del CSS.
 */

/** Lo común a todas las gráficas de la aplicación. `ENTERING_MS` es también lo que dura `data-entering` en el panel que se abre. */
export { CHART_ANIMATION_MS, ENTERING_MS, GROW_MAX_DELAY_MS, GROW_MS, GROW_STEP_MS, growDelay, usePrefersReducedMotion } from "@/lib/chart-motion";
/** El fundido del panel (el CSS de `analytics-enter`). */
export const ENTER_MS = 240;
/** El conteo de las cifras de la franja. */
export const COUNT_UP_MS = 700;

/** Si el panel de la pestaña acaba de abrirse (lleva `data-entering`). Lo da la página a cada pestaña. */
export const PanelEnteringContext = createContext(false);

/** Las gráficas de recharts se animan sólo al abrir su pestaña y sin «reducir movimiento». */
export function useChartAnimation(): boolean {
  const entering = useContext(PanelEnteringContext);
  const reduced = usePrefersReducedMotion();
  return entering && !reduced;
}
