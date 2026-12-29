import { useCallback, useState } from "react";

/** Cómo se ve una lista del panel de plataforma (spec 007). */
export type AdminView = "tarjetas" | "lista";
export type AdminViewScreen = "negocios" | "usuarios";

const keyOf = (screen: AdminViewScreen) => `agenda360.admin.vista.${screen}`;

/** Sin haber elegido: los negocios, en lista, que los compara de un vistazo (spec 081). */
const DEFAULTS: Record<AdminViewScreen, AdminView> = { negocios: "lista", usuarios: "tarjetas" };

function readView(screen: AdminViewScreen): AdminView {
  try {
    const saved = window.localStorage.getItem(keyOf(screen));
    return saved === "lista" || saved === "tarjetas" ? saved : DEFAULTS[screen];
  } catch {
    return DEFAULTS[screen];
  }
}

/**
 * Tarjetas o lista, recordado en este navegador (no en la cuenta). Si el navegador no deja guardarlo
 * (navegación privada, almacenamiento bloqueado), vale la de siempre de cada página.
 */
export function useViewPreference(screen: AdminViewScreen) {
  const [view, setView] = useState<AdminView>(() => readView(screen));
  const change = useCallback(
    (next: AdminView) => {
      setView(next);
      try {
        window.localStorage.setItem(keyOf(screen), next);
      } catch {
        // Sin almacenamiento: vale para esta visita.
      }
    },
    [screen],
  );
  return [view, change] as const;
}
