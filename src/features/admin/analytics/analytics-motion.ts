import { createContext, useContext, useSyncExternalStore } from "react";

/**
 * El movimiento de la analítica (spec 066, historia 6; constitución 1.60.0): todo dura menos de un segundo, sólo pasa al
 * abrir una pestaña (y la franja cuenta al cargar y al cambiar de periodo), nunca al filtrar, buscar u ordenar, y nada
 * con «reducir movimiento». Las animaciones de CSS están en src/index.css (`analytics-…`); éstas son sus medidas, que
 * `check:analytics-view` compara con las del CSS.
 */

/** Lo que dura `data-entering` en el panel que se abre: las barras sólo crecen mientras está. */
export const ENTERING_MS = 900;
/** Lo que tarda una barra en crecer (el CSS de `analytics-grow-x` y `analytics-grow-y`). */
export const GROW_MS = 600;
/** Cada barra empieza un poco después que la anterior, hasta este tope: así la última termina dentro de `ENTERING_MS`. */
export const GROW_STEP_MS = 40;
export const GROW_MAX_DELAY_MS = 240;
/** El fundido del panel (el CSS de `analytics-enter`). */
export const ENTER_MS = 240;
/** Las gráficas de recharts (citas, ingresos, tasas y demanda). */
export const CHART_ANIMATION_MS = 500;
/** El conteo de las cifras de la franja. */
export const COUNT_UP_MS = 700;

/** El retraso de la barra `index` (0, 40, 80… hasta 240 ms), para la variable `--delay` del CSS. */
export const growDelay = (index: number) => `${Math.min(Math.max(index, 0) * GROW_STEP_MS, GROW_MAX_DELAY_MS)}ms`;

const REDUCE_QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const query = window.matchMedia(REDUCE_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

const reducedNow = () => typeof window !== "undefined" && !!window.matchMedia && window.matchMedia(REDUCE_QUERY).matches;

/** Si el aparato pide «reducir movimiento»; sigue el cambio si se activa con la página abierta. */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, reducedNow, () => false);
}

/** Si el panel de la pestaña acaba de abrirse (lleva `data-entering`). Lo da la página a cada pestaña. */
export const PanelEnteringContext = createContext(false);

/** Las gráficas de recharts se animan sólo al abrir su pestaña y sin «reducir movimiento». */
export function useChartAnimation(): boolean {
  const entering = useContext(PanelEnteringContext);
  const reduced = usePrefersReducedMotion();
  return entering && !reduced;
}
