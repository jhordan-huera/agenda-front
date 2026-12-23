/**
 * La hoja de Google que se vio con el código anterior (spec 078). Al publicar el nuevo, su lista de estados sigue siendo la de antes
 * hasta que el panel se la manda: se recuerda en este navegador para mandársela sola la primera vez que conteste con el nuevo.
 */
const KEY = "agenda360:hoja-atrasada";

/** Anota si la hoja va atrasada y dice si toca mandarle los estados de ahora: ya no lo está y antes sí. */
export function owesStatuses(outdated: boolean): boolean {
  try {
    if (outdated) localStorage.setItem(KEY, "1");
    return !outdated && localStorage.getItem(KEY) === "1";
  } catch {
    // Sin almacenamiento (modo privado estricto): queda el botón «Ya lo hice, comprobar».
    return false;
  }
}

export function statusesSent(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Igual que arriba.
  }
}
