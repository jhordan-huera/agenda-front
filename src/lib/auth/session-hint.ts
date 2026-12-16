/**
 * Si este aparato tenía sesión la última vez: sólo un «sí», sin nada de la cuenta. main.tsx lo mira al abrir el panel.
 * Con la marca, el panel se descarga mientras llega la sesión, como siempre; sin ella (alguien que nunca entró aquí, o
 * PageSpeed), primero se mira la sesión y, si no hay, se va directo al inicio de sesión sin descargar el panel.
 */
const SESSION_HINT_KEY = "agenda360:con-sesion";

/** SessionProvider la pone al tener sesión y la quita al no tenerla (salir, sesión caducada). */
export function rememberSessionHint(signedIn: boolean) {
  try {
    if (signedIn) localStorage.setItem(SESSION_HINT_KEY, "1");
    else localStorage.removeItem(SESSION_HINT_KEY);
  } catch {
    // Sin almacenamiento: al abrir el panel se mira primero la sesión.
  }
}

export function hadSessionHere(): boolean {
  try {
    return localStorage.getItem(SESSION_HINT_KEY) === "1";
  } catch {
    return false;
  }
}
