import "./snowfall.css";
import { useState, type CSSProperties } from "react";
import { Snowflake } from "@/components/icons";
import { FLAKES_COMPUTER, FLAKES_PHONE, makeFlakes } from "./flakes";

/**
 * La nieve que cae sobre la página (la carga SeasonSnow sólo en temporada). Es un adorno: no recibe clics y los
 * lectores de pantalla no la leen.
 */
export default function Snowfall() {
  const [flakes] = useState(() => makeFlakes(window.matchMedia("(min-width: 768px)").matches ? FLAKES_COMPUTER : FLAKES_PHONE));
  return (
    <div className="snowfall" aria-hidden>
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
          <Snowflake />
        </span>
      ))}
    </div>
  );
}
