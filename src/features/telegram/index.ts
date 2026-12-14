/**
 * Telegram y el calendario del profesional (spec 062).
 *
 * Qué hace: la tarjeta «Avisos por Telegram» (activar con el QR de un código de un solo uso, ver a qué cuenta quedó
 * unida y desconectar), la de su agenda en el calendario del celular (abrir la página que la agrega, la última
 * lectura y cambiar el enlace) y la página pública /calendario/:token, que agrega la suscripción según el aparato.
 * Qué ofrece: TelegramCard y CalendarFeedCard, para «Tu agenda» (Configuración → Perfil) y la ficha del profesional;
 * useTelegramConnected, para que la ficha sepa si sus avisos también llegan por Telegram; y loadCalendarSubscribePage,
 * la página, que el router carga aparte.
 * De qué depende: la API por hooks/queries/use-telegram, la sesión (features/auth), el negocio (su zona horaria), la
 * detección del iPhone y el iPad (features/install) y los componentes compartidos.
 */
export { CalendarFeedCard } from "./calendar-feed-card";
export { TelegramCard } from "./telegram-card";
export type { AgendaPerson } from "./agenda-card-parts";
export { useTelegramConnected } from "./use-telegram-connected";

/** La página /calendario/:token, en su propio archivo descargable: el panel no la carga. */
export const loadCalendarSubscribePage = () => import("./calendar-subscribe-page");
