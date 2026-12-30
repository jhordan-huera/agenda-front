import { useEffect, useState, useSyncExternalStore } from "react";

/**
 * El movimiento de las gráficas en toda la aplicación: aparecen al abrir la página o la pestaña, en menos de un segundo, y se quedan
 * quietas al filtrar, buscar, ordenar o cambiar de cifra. Nada con «reducir movimiento». Nació en la analítica del super admin (spec 066;
 * analytics-motion.ts, que añade lo de sus pestañas). Las animaciones de CSS están en src/index.css (`panel-…`).
 */

/** El rato en que una gráfica recién abierta se mueve. */
export const ENTERING_MS = 900;
/** Lo que tarda una barra en crecer (el CSS de `panel-grow-x` y `panel-grow-y`). */
export const GROW_MS = 600;
/** Cada barra empieza un poco después que la anterior, hasta este tope: así la última termina dentro de `ENTERING_MS`. */
export const GROW_STEP_MS = 40;
export const GROW_MAX_DELAY_MS = 240;
/** Las gráficas de recharts. */
export const CHART_ANIMATION_MS = 500;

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

/** Si lo que se acaba de abrir todavía está entrando. `ready`: cuando ya están sus datos; hasta entonces no empieza a contar. */
export function useEntering(ready = true): boolean {
  const [over, setOver] = useState(false);
  useEffect(() => {
    if (!ready || over) return;
    const timer = window.setTimeout(() => setOver(true), ENTERING_MS);
    return () => window.clearTimeout(timer);
  }, [ready, over]);
  return !over;
}

/** `isAnimationActive` de una gráfica de recharts: sólo al aparecer, y no con «reducir movimiento». */
export function useChartEntrance(ready = true): boolean {
  const entering = useEntering(ready);
  const reduced = usePrefersReducedMotion();
  return entering && !reduced;
}
