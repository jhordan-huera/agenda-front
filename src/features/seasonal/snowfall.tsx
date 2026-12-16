import "./snowfall.css";
import { useState, type CSSProperties } from "react";
import { makeFlakes, SNOW_CALM, SNOW_FULL } from "./flakes";

/**
 * El copo: el dibujo «ac_unit» de Material Symbols Rounded 400 (Google, licencia Apache 2.0). Es propio de la nieve y
 * no de los íconos del sistema, que siguen con Iconoir.
 */
const SNOWFLAKE = (
  <svg viewBox="0 0 24 24" fill="currentColor">
    <path d="m11 17.85l-2.575 2.525q-.275.275-.687.275t-.688-.3q-.3-.275-.3-.687t.3-.713L11 15v-2H9l-3.975 3.975q-.275.275-.687.275t-.713-.3q-.275-.275-.275-.687t.275-.688L6.15 13H2.975q-.425 0-.7-.288T2 12t.288-.712T3 11h3.15L3.625 8.45q-.275-.275-.275-.687t.3-.713q.275-.275.688-.275t.712.275L9 11h2V9L7.025 5.05q-.275-.275-.275-.687t.3-.713q.275-.275.688-.275t.687.275L11 6.15V3q0-.425.288-.712T12 2t.713.288T13 3v3.15l2.55-2.5q.275-.275.688-.275t.712.275q.275.3.275.713t-.275.687L13 9v2h2l3.95-3.95q.275-.275.688-.275t.712.3q.275.275.275.687t-.275.688L17.85 11H21q.425 0 .713.288T22 12t-.288.713T21 13h-3.15l2.5 2.575q.275.275.275.688t-.275.687q-.3.3-.712.3t-.688-.3L15 13h-2v2l3.95 3.975q.275.275.275.688t-.3.712q-.275.275-.687.275t-.688-.275L13 17.85v3.175q0 .425-.288.7T12 22t-.712-.288T11 21z" />
  </svg>
);

/**
 * La nieve que cae sobre la página (la carga SeasonSnow sólo en temporada). Es un adorno: no recibe clics y los
 * lectores de pantalla no la leen. Con `calm` (la reserva y el acceso) caen menos copos, más lentos y por detrás del
 * contenido.
 */
export default function Snowfall({ calm = false }: { calm?: boolean }) {
  const [flakes] = useState(() => {
    const profile = calm ? SNOW_CALM : SNOW_FULL;
    const count = window.matchMedia("(min-width: 768px)").matches ? profile.computer : profile.phone;
    return makeFlakes(count, profile.duration);
  });
  return (
    <div className="snowfall" aria-hidden data-calm={calm || undefined}>
      {flakes.map((flake, index) => (
        <span
          key={index}
          style={
            {
              "--left": `${flake.left.toFixed(1)}%`,
              "--size": `${flake.size.toFixed(1)}px`,
              "--opacity": flake.opacity.toFixed(2),
              "--duration": `${flake.duration.toFixed(1)}s`,
              "--delay": `${flake.delay.toFixed(1)}s`,
              "--sway": `${flake.sway.toFixed(0)}px`,
              "--turn": `${flake.turn.toFixed(0)}deg`,
            } as CSSProperties
          }
        >
          {SNOWFLAKE}
        </span>
      ))}
    </div>
  );
}
