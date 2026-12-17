import { useEffect, useRef, useState } from "react";
import { COUNT_UP_MS, usePrefersReducedMotion } from "./analytics-motion";

/** Sale rápido y frena al llegar. */
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/**
 * Una cifra de la franja que cuenta hasta su valor (spec 066, historia 6): desde 0 la primera vez y desde la que se ve
 * al cambiar de periodo, en `COUNT_UP_MS`. Con «reducir movimiento», el valor al momento. Las cifras van con ancho fijo
 * (`tabular-nums`) para que nada salte mientras cuentan.
 */
export function useCountUp(target: number): number {
  const reduced = usePrefersReducedMotion();
  const [shown, setShown] = useState(reduced ? target : 0);
  // La cifra que se ve, para empezar desde ella si el valor cambia a mitad del conteo.
  const shownRef = useRef(shown);

  useEffect(() => {
    const show = (value: number) => {
      shownRef.current = value;
      setShown(value);
    };
    const from = shownRef.current;
    if (reduced || from === target) {
      if (from !== target) show(target);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / COUNT_UP_MS);
      show(from + (target - from) * easeOut(t));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, reduced]);

  return shown;
}
