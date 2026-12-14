import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useBusinessId } from "@/features/auth/use-session";
import { data, DataError } from "@/lib/data";
import type { TelegramStatus } from "@/types";
import { queryKeys } from "./query-keys";
import { useInvalidateActivity } from "./use-invalidate-activity";

/** Mientras hay un código vigente, cada cuánto se mira si el profesional ya tocó «Iniciar» en Telegram. */
const LINK_POLL_MS = 3_000;

/**
 * Los avisos por Telegram y el calendario de una ficha (spec 062). `waitingLink`: hay un código en pantalla y se
 * pregunta cada 3 s hasta que el chat queda unido. Sin la ruta en la API (un front publicado antes) o sin permiso no
 * se reintenta: las tarjetas no se muestran. Sin `professionalId` (una ficha sin guardar) no pregunta nada.
 */
export function useTelegramStatus(professionalId: string | undefined, waitingLink = false) {
  const businessId = useBusinessId();
  return useQuery({
    queryKey: queryKeys.telegram(businessId, professionalId ?? ""),
    queryFn: () => data.telegram.status(businessId, professionalId!),
    enabled: Boolean(professionalId),
    refetchInterval: waitingLink ? LINK_POLL_MS : false,
    retry: (failures, error) => !isUnavailable(error) && failures < 2,
    staleTime: 60_000,
  });
}

/** La ruta no existe o no es de esta persona: no hay nada que mostrar. */
export const isUnavailable = (error: unknown) =>
  error instanceof DataError && (error.code === "not_found" || error.code === "forbidden");

/** Un código nuevo para vincular. No va a la actividad: sólo el vínculo. */
export function useCreateTelegramCode(professionalId: string) {
  const businessId = useBusinessId();
  return useMutation({ mutationFn: () => data.telegram.createCode(businessId, professionalId) });
}

export function useDisconnectTelegram(professionalId: string) {
  const businessId = useBusinessId();
  const queryClient = useQueryClient();
  const invalidateActivity = useInvalidateActivity();
  return useMutation({
    mutationFn: () => data.telegram.disconnect(businessId, professionalId),
    onSuccess: () => {
      queryClient.setQueryData<TelegramStatus>(queryKeys.telegram(businessId, professionalId), (current) =>
        current && { ...current, link: null },
      );
      void invalidateActivity();
    },
  });
}

/** «Cambiar el enlace»: la respuesta ya trae el nuevo, sin lectura. */
export function useResetCalendarFeed(professionalId: string) {
  const businessId = useBusinessId();
  const queryClient = useQueryClient();
  const invalidateActivity = useInvalidateActivity();
  return useMutation({
    mutationFn: () => data.telegram.resetCalendarFeed(businessId, professionalId),
    onSuccess: (calendar) => {
      queryClient.setQueryData<TelegramStatus>(queryKeys.telegram(businessId, professionalId), (current) =>
        current && { ...current, calendar },
      );
      void invalidateActivity();
    },
  });
}

/** La página pública /calendario/:token (sin sesión). */
export function usePublicCalendarFeed(token: string) {
  return useQuery({
    queryKey: queryKeys.publicCalendar(token),
    queryFn: () => data.telegram.publicCalendar(token),
    retry: false,
  });
}
