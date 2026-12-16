/**
 * La temporada de la nieve (pedido del dueño, 2026-12-16): del 1 de diciembre al 6 de enero, los dos incluidos, cada
 * año y en todos los negocios. Se mira la fecha del aparato de quien visita, sin preguntar nada a la API.
 */
export function isSnowSeason(date: Date): boolean {
  const month = date.getMonth();
  return month === 11 || (month === 0 && date.getDate() <= 6);
}
