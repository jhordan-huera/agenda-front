/**
 * La pantalla de carga de index.html (#boot-screen) se abre como una puerta doble cuando la app ya pintó su página
 * (pedido del dueño, 2026-12-16). Mientras la app sólo muestre FullPageLoader (la misma pantalla, marcada con
 * `data-page-loader`), la puerta sigue cerrada encima, así se abre una sola vez y sobre la página de verdad.
 *
 * - Si la app llegó antes de que la pantalla se alcanzara a ver (aparece a los 0,15 s), se quita sin abrirse: a quien
 *   carga rápido no se le hace esperar.
 * - Con menos movimiento, sólo se desvanece (los estilos están en index.html).
 * - Si la página tarda más de 10 s, se abre igual: debajo queda FullPageLoader, que se ve idéntico.
 * - Mientras se abre ya no recibe clics: la página se puede usar desde el primer instante.
 * - Se abre con los colores con que salió (los del panel, si los tiene), aunque la app cambie los suyos mientras.
 */
const MAX_WAIT_MS = 10_000;
/** Por si no llega el fin de la animación (pestaña en segundo plano): un poco más de lo que dura (0,9 s). */
const REMOVE_AFTER_MS = 1_500;
/** Los colores de la pantalla: los de Agenda360 en index.html, o los del panel que pone public/theme-boot.js. */
export const SCREEN_COLORS = ["--boot-ink", "--boot-paper", "--boot-highlight", "--boot-soft"] as const;

export function openBootScreenWhenReady(root: HTMLElement) {
  const screen = document.getElementById("boot-screen");
  if (!screen) return;
  keepScreenColors(screen);
  let opened = false;
  const open = () => {
    if (opened) return;
    opened = true;
    observer.disconnect();
    window.clearTimeout(timer);
    openDoors(screen);
  };
  const check = () => {
    if (root.firstElementChild && !root.querySelector("[data-page-loader]")) open();
  };
  const observer = new MutationObserver(check);
  const timer = window.setTimeout(open, MAX_WAIT_MS);
  observer.observe(root, { childList: true, subtree: true });
  check();
}

/**
 * Deja fijos en las hojas los colores con que salió la pantalla. Los del panel los pone theme-boot.js con
 * html.brand-boot, y la app los quita (dropBootColors) en cuanto aplica los suyos, antes de que la puerta termine de
 * abrirse: sin esto, la puerta se volvía naranja (los de Agenda360) al abrirse. Va antes de que React pinte nada.
 */
function keepScreenColors(screen: HTMLElement) {
  for (const door of screen.querySelectorAll<HTMLElement>(".boot-door")) {
    const style = getComputedStyle(door);
    for (const name of SCREEN_COLORS) {
      const value = style.getPropertyValue(name).trim();
      if (value) door.style.setProperty(name, value);
    }
  }
}

function openDoors(screen: HTMLElement) {
  if (Number.parseFloat(getComputedStyle(screen).opacity) < 0.5) {
    screen.remove();
    return;
  }
  const remove = () => screen.remove();
  screen.addEventListener("animationend", (event) => {
    if (event.animationName === "boot-door-right" || event.animationName === "boot-out") remove();
  });
  window.setTimeout(remove, REMOVE_AFTER_MS);
  screen.removeAttribute("role");
  screen.setAttribute("aria-hidden", "true");
  screen.classList.add("is-open");
}
