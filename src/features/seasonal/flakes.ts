/** Los copos de la nieve, al azar: los datos que dibuja snowfall.tsx (y que comprueba `npm run check:snow`). */

/** Cómo nieva en una pantalla: cuántos copos (menos en el celular) y cuánto tardan en cruzarla. */
export interface SnowProfile {
  phone: number;
  computer: number;
  /** Cuánto tarda un copo en cruzar la pantalla, en s: más es más lento. */
  duration: readonly [number, number];
}

/** En la portada y las especialidades: nieve de fiesta, por encima de todo. */
export const SNOW_FULL: SnowProfile = { phone: 40, computer: 70, duration: [9, 18] };
/**
 * En la reserva y el acceso, donde se lee y se escribe (pedido del dueño, 2026-12-16): menos copos, más lentos y
 * por detrás del contenido (snowfall.css).
 */
export const SNOW_CALM: SnowProfile = { phone: 20, computer: 30, duration: [14, 24] };

/**
 * El tamaño de los copos, en px. Todos llevan el dibujo de Material «ac_unit», sin bolitas (pedido del dueño,
 * 2026-12-16); los más chicos parecen más lejanos.
 */
export const FLAKE_SIZE: readonly [number, number] = [12, 24];

export interface Flake {
  /** Dónde cae, en % del ancho. */
  left: number;
  /** Tamaño en px. */
  size: number;
  opacity: number;
  /** Cuánto tarda en cruzar la pantalla, en s. */
  duration: number;
  /** Empieza a mitad de camino (retraso negativo): al abrir la página ya hay nieve repartida. */
  delay: number;
  /** Cuánto se mece a mitad de camino, en px. */
  sway: number;
  /** Cuánto gira hasta abajo, en grados. */
  turn: number;
}

export function makeFlakes(
  count: number,
  durations: readonly [number, number] = SNOW_FULL.duration,
  random: () => number = Math.random,
): Flake[] {
  const between = (min: number, max: number) => min + random() * (max - min);
  return Array.from({ length: count }, () => {
    const duration = between(...durations);
    return {
      left: between(0, 100),
      size: between(...FLAKE_SIZE),
      opacity: between(0.65, 0.95),
      duration,
      delay: -between(0, duration),
      sway: between(-24, 24),
      turn: between(-180, 180),
    };
  });
}
