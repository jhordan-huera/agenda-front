import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";
import { openBootScreenWhenReady } from "@/app/boot-screen";
import { PageAnalytics } from "@/app/page-analytics";
import { AppProviders } from "@/app/providers";
import { createAppRouter } from "@/app/router";
import { ProductionDbBanner } from "@/components/layout/production-db-banner";
import { openNotificationClicks } from "@/features/push/notification-navigation";
import { peekEarlyResponse } from "@/lib/api/client";
import { loginPathFor } from "@/lib/auth/next-path";
import { hadSessionHere } from "@/lib/auth/session-hint";
import { installGlobalErrorHandlers, recordPage } from "@/lib/error-reports";
import "./index.css";
// Guarda el aviso de "se puede instalar" aunque llegue antes de que se monte el panel.
import "@/features/install/install-prompt";

// Algunos navegadores (Vivaldi, Safari) siguen mostrando en la pestaña un icono anterior guardado
// en su caché. Al volver a declararlo al arrancar, con una versión en la URL, pintan el actual.
// Sube con cada icono nuevo: "tomate-1" es el de la spec 033.
const ICON_VERSION = "tomate-1";
for (const link of document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]')) {
  link.href = `${link.getAttribute("href")}?v=${ICON_VERSION}`;
}

// Avisos de errores a Sentry (spec 044): los errores sin atrapar y las páginas recorridas (limpias), por si
// hay que avisar de uno. Sentry se descarga sólo con el primer error.
installGlobalErrorHandlers();

/**
 * El panel sin sesión va directo al inicio de sesión, antes de crear el enrutador: así no descarga las pantallas del
 * panel (unos 90 archivos) sólo para redirigir (PageSpeed, 2026-12-15). Usa la sesión que public/early-data.js ya
 * pidió y se la deja a la app (lee una copia). Si este aparato tenía sesión, no espera: el panel se descarga mientras
 * llega, como siempre. Con sesión, sin red o con un error, todo sigue como siempre.
 */
async function skipPanelWithoutSession() {
  const early = hadSessionHere() ? null : peekEarlyResponse("/auth/session");
  if (!early) return;
  try {
    const response = await early;
    if (!response.ok || (await response.clone().json()) !== null) return;
    const { pathname, search } = window.location;
    window.history.replaceState(null, "", loginPathFor(pathname, search));
  } catch {
    // Sin red: el panel muestra su aviso y vuelve a intentar, como siempre.
  }
}

void skipPanelWithoutSession().then(() => {
  const router = createAppRouter();
  recordPage(window.location.pathname);
  router.subscribe((state) => recordPage(state.location.pathname));
  // Al tocar un aviso en el celular con la app abierta, abre su pantalla sin recargar (spec 013).
  openNotificationClicks((url) => void router.navigate(url));

  const rootElement = document.getElementById("root")!;
  createRoot(rootElement).render(
    <StrictMode>
      <AppProviders>
        <RouterProvider router={router} />
        <PageAnalytics router={router} />
        {import.meta.env.DEV && <ProductionDbBanner />}
      </AppProviders>
    </StrictMode>,
  );
  // La pantalla de carga de index.html se abre como una puerta cuando ya está la página.
  openBootScreenWhenReady(rootElement);
});
