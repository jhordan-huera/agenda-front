/** Los copos de la nieve, al azar: los datos que dibuja snowfall.tsx (y que comprueba `npm run check:snow`). */

/** Cuántos copos: menos en el celular, para que no tape la pantalla. */
export const FLAKES_PHONE = 40;
export const FLAKES_COMPUTER = 70;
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

export function makeFlakes(count: number, random: () => number = Math.random): Flake[] {
  const between = (min: number, max: number) => min + random() * (max - min);
  return Array.from({ length: count }, () => {
    const duration = between(9, 18);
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
