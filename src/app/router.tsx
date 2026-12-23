import type { ComponentType } from "react";
import { createBrowserRouter, Navigate, type RouteObject } from "react-router";
import { FullPageLoader } from "@/components/shared/full-page-loader";
import { AuthLayout } from "@/components/layout/auth-layout";
import { RootLayout } from "@/components/layout/root-layout";
import { isStaleAssetError, reloadForNewVersion } from "@/lib/new-version";
import ForgotPasswordPage from "@/pages/auth/forgot-password-page";
import LoginPage from "@/pages/auth/login-page";
import RegisterPage from "@/pages/auth/register-page";
import LandingPage from "@/pages/landing-page";
import NotFoundPage from "@/pages/not-found-page";
import RouteErrorPage from "@/pages/route-error-page";

/**
 * Carga diferida de una página (code splitting por ruta). Si la pestaña es de antes de un
 * despliegue, la página ya no existe en el servidor: se recarga para traer la versión nueva.
 */
const lazyPage = (load: () => Promise<{ default: ComponentType }>) => async () => {
  try {
    return { Component: (await load()).default };
  } catch (error) {
    if (isStaleAssetError(error) && reloadForNewVersion()) return new Promise<never>(() => {});
    throw error;
  }
};

const routes: RouteObject[] = [
  {
    Component: RootLayout,
    ErrorBoundary: RouteErrorPage,
    HydrateFallback: FullPageLoader,
    children: [
      { path: "/", Component: LandingPage },
      {
        Component: AuthLayout,
        children: [
          { path: "/login", Component: LoginPage },
          { path: "/register", Component: RegisterPage },
          { path: "/forgot-password", Component: ForgotPasswordPage },
        ],
      },
      { path: "/onboarding", lazy: lazyPage(() => import("@/pages/onboarding-page")) },
      {
        path: "/dashboard",
        lazy: lazyPage(() => import("@/components/layout/dashboard-layout")),
        children: [
          { index: true, lazy: lazyPage(() => import("@/pages/dashboard/dashboard-page")) },
          { path: "calendar", lazy: lazyPage(() => import("@/pages/dashboard/calendar-page")) },
          { path: "clients", lazy: lazyPage(() => import("@/pages/dashboard/clients-page")) },
          // Importar pacientes desde un Excel o un CSV (spec 012). La ruta fija gana a clients/:id.
          { path: "clients/importar", lazy: lazyPage(() => import("@/pages/dashboard/client-import-page")) },
          { path: "clients/:id", lazy: lazyPage(() => import("@/pages/dashboard/client-detail-page")) },
          { path: "clients/:id/historia-clinica", lazy: lazyPage(() => import("@/pages/dashboard/clinical-print-page")) },
          { path: "services", lazy: lazyPage(() => import("@/pages/dashboard/services-page")) },
          { path: "professionals", lazy: lazyPage(() => import("@/pages/dashboard/professionals-page")) },
          { path: "schedule", lazy: lazyPage(() => import("@/pages/dashboard/schedule-page")) },
          { path: "reports", lazy: lazyPage(() => import("@/pages/dashboard/reports-page")) },
          { path: "settings", lazy: lazyPage(() => import("@/pages/dashboard/settings-page")) },
          // Tarjeta de fidelización (spec 052): «Fidelización» y «Escanear» (el QR de la cuenta del paciente).
          { path: "fidelizacion", lazy: lazyPage(() => import("@/pages/dashboard/loyalty-page")) },
          { path: "escanear", lazy: lazyPage(() => import("@/pages/dashboard/scan-page")) },
          // La página «Avisos» de la campana (spec 014).
          { path: "notices", lazy: lazyPage(() => import("@/pages/dashboard/notices-page")) },
          { path: "clinical-templates", lazy: lazyPage(() => import("@/pages/dashboard/clinical-templates-page")) },
          { path: "clinical-templates/new", lazy: lazyPage(() => import("@/pages/dashboard/clinical-template-editor-page")) },
          { path: "clinical-templates/:id", lazy: lazyPage(() => import("@/pages/dashboard/clinical-template-editor-page")) },
        ],
      },
      {
        // Panel de plataforma: sólo super admin (el layout redirige al resto; el backend lo vuelve a comprobar).
        path: "/admin",
        lazy: lazyPage(() => import("@/components/layout/admin-layout")),
        children: [
          { index: true, lazy: lazyPage(() => import("@/pages/admin/admin-overview-page")) },
          { path: "businesses", lazy: lazyPage(() => import("@/pages/admin/admin-businesses-page")) },
          { path: "businesses/:id", lazy: lazyPage(() => import("@/pages/admin/admin-business-detail-page")) },
          // El cobro de las mensualidades (spec 029): los comprobantes por revisar y los cobros de cada estado.
          { path: "billing", lazy: lazyPage(() => import("@/pages/admin/admin-billing-page")) },
          { path: "analytics", lazy: lazyPage(() => import("@/pages/admin/admin-analytics-page")) },
          // El calendario de la plataforma (spec 035): sólo cifras, sin pacientes.
          { path: "calendar", lazy: lazyPage(() => import("@/pages/admin/admin-calendar-page")) },
          // La pantalla «Base de datos» (spec 024): sólo el super admin principal (la página y la API lo comprueban).
          { path: "database", lazy: lazyPage(() => import("@/pages/admin/admin-database-page")) },
          { path: "users", lazy: lazyPage(() => import("@/pages/admin/admin-users-page")) },
          { path: "plans", lazy: lazyPage(() => import("@/pages/admin/admin-plans-page")) },
          { path: "categories", lazy: lazyPage(() => import("@/pages/admin/admin-categories-page")) },
          { path: "activity", lazy: lazyPage(() => import("@/pages/admin/admin-activity-page")) },
          // Los negocios a quienes ofrecer Agenda360, en un Excel (spec 075).
          { path: "prospects", lazy: lazyPage(() => import("@/pages/admin/admin-prospects-page")) },
          // Los mensajes del WhatsApp del equipo, como un chat (spec 074).
          { path: "whatsapp", lazy: lazyPage(() => import("@/pages/admin/admin-whatsapp-page")) },
          { path: "settings", lazy: lazyPage(() => import("@/pages/admin/admin-settings-page")) },
          { path: "notices", lazy: lazyPage(() => import("@/pages/admin/admin-notices-page")) },
        ],
      },
      { path: "/book/:username", lazy: lazyPage(() => import("@/pages/booking-page")) },
      { path: "/pago/:token", lazy: lazyPage(() => import("@/pages/payment-page")) },
      // «Tu cita» (spec 010): el enlace de los emails para confirmar que va o cancelar, sin sesión.
      { path: "/cita/:token", lazy: lazyPage(() => import("@/pages/appointment-page")) },
      // La lista de espera (spec 047): el enlace de los emails para ver lo que pidió y salir, sin sesión.
      { path: "/lista-de-espera/:token", lazy: lazyPage(() => import("@/pages/waitlist-page")) },
      // La encuesta después de la cita (spec 048): el enlace del email del día siguiente, sin sesión.
      { path: "/encuesta/:token", lazy: lazyPage(() => import("@/pages/survey-page")) },
      // El recordatorio de control (spec 051): «No quiero recibir estos recordatorios», sin sesión.
      { path: "/recordatorio/:token", lazy: lazyPage(() => import("@/pages/control-reminder-page")) },
      // La cuenta del paciente (spec 052): su tarjeta, el enlace del consultorio para la contraseña y el QR.
      { path: "/mi-tarjeta", lazy: lazyPage(() => import("@/pages/patient/patient-card-page")) },
      { path: "/mi-tarjeta/clave/:token", lazy: lazyPage(() => import("@/pages/patient/patient-reset-page")) },
      { path: "/q/:token", lazy: lazyPage(() => import("@/pages/patient/qr-landing-page")) },
      // La agenda del profesional en el calendario del celular (spec 062): el enlace del panel y de /calendario en Telegram.
      // El módulo se pide al abrirla (por su index.ts): importado aquí arriba, sus tarjetas irían en el arranque.
      {
        path: "/calendario/:token",
        lazy: lazyPage(async () => (await import("@/features/telegram")).loadCalendarSubscribePage()),
      },
      { path: "/privacidad", lazy: lazyPage(() => import("@/pages/privacy-page")) },
      // Las páginas por especialidad (spec 041); las direcciones con tilde llevan a la de siempre.
      ...["/psicologos", "/fisioterapeutas", "/odontologos"].map((path) => ({ path, lazy: lazyPage(() => import("@/pages/specialty-page")) })),
      { path: "/psicólogos", element: <Navigate to="/psicologos" replace /> },
      { path: "/odontólogos", element: <Navigate to="/odontologos" replace /> },
      { path: "*", Component: NotFoundPage },
    ],
  },
];

/**
 * El enrutador de la app. Se crea al arrancar (main.tsx), después de mirar la sesión en el panel: al crearlo ya
 * empieza a descargar las pantallas de la dirección actual.
 */
export const createAppRouter = () => createBrowserRouter(routes);
