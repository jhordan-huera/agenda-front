import { useCallback, useRef, type MouseEvent } from "react";

/** De un punto de la gráfica (en píxeles, desde su esquina) al dato de su eje de categorías; undefined fuera. */
export type ChartPick = (x: number, y: number) => unknown;

/**
 * Para el contenedor de una gráfica (spec 057): `register` va a su PickLayer y `onClick` al elemento que la envuelve.
 * Al tocar, convierte el punto en el dato de esa posición y se lo pasa a `onPick`.
 */
export function useChartPick<T>(onPick: (value: T) => void) {
  const pick = useRef<ChartPick | null>(null);
  const register = useCallback((next: ChartPick) => {
    pick.current = next;
  }, []);
  const onClick = (event: MouseEvent<HTMLElement>) => {
    const surface = event.currentTarget.querySelector("svg.recharts-surface");
    if (!surface || !pick.current) return;
    const box = surface.getBoundingClientRect();
    const value = pick.current(event.clientX - box.left, event.clientY - box.top);
    if (value !== undefined && value !== null) onPick(value as T);
  };
  return { register, onClick };
}
