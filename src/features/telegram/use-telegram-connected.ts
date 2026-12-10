import { useTelegramStatus } from "@/hooks/queries/use-telegram";

/**
 * ¿Le llegan a esta ficha los avisos por Telegram? Sólo con el bot configurado y el chat unido. Mientras carga, sin la
 * ruta en la API o sin permiso, false. Sin `professionalId` (una ficha sin guardar o sin permiso) no pregunta nada.
 */
export function useTelegramConnected(professionalId: string | undefined): boolean {
  const status = useTelegramStatus(professionalId);
  return Boolean(status.data?.configured && status.data.link);
}
