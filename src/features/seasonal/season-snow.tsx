import { lazy, Suspense, useEffect, useState } from "react";
import { isSnowSeason } from "./season";

const Snowfall = lazy(() => import("./snowfall"));

/**
 * La nieve de fin de año (pedido del dueño, 2026-12-16) en la portada, las páginas de especialidad, la de reservas y
 * las de acceso (login, registro y recuperar la contraseña).
 * Del 1 de diciembre al 6 de enero se enciende sola. Fuera de esas fechas, o si el aparato pide menos movimiento, no
 * se descarga nada. En temporada se carga cuando el navegador queda libre, para no retrasar la página.
 * `calm` es para las pantallas donde se lee y se escribe (la reserva y el acceso): menos copos, más lentos y por
 * detrás del contenido, que tiene que llevar `relative z-10`.
 */
export function SeasonSnow({ calm = false }: { calm?: boolean }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!isSnowSeason(new Date()) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(() => setShow(true), { timeout: 2000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(() => setShow(true), 500);
    return () => clearTimeout(id);
  }, []);
  if (!show) return null;
  return (
    <Suspense fallback={null}>
      <Snowfall calm={calm} />
    </Suspense>
  );
}
