import { isPanelPath } from "@/lib/auth/next-path";

/**
 * Al tocar un aviso con la app ya abierta, el service worker (src/sw.ts) enfoca esa ventana y le pide
 * abrir la pantalla del aviso: se navega sin recargar (spec 013, R16). Sólo rutas propias del panel o
 * de /admin. main.tsx lo llama al crear el enrutador; los mensajes que llegaron antes se entregan ahí.
 */
export function openNotificationClicks(navigate: (url: string) => void) {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.addEventListener("message", (event: MessageEvent) => {
    const message = event.data as { type?: unknown; url?: unknown } | null;
    if (message?.type === "agenda360:abrir" && isPanelPath(message.url)) navigate(message.url);
  });
  navigator.serviceWorker.startMessages();
}
