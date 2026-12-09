import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useBusinessId } from "@/features/auth/use-session";
import { data } from "@/lib/data";
import type { Client } from "@/types";
import { queryKeys } from "./query-keys";
import { useInvalidateActivity } from "./use-invalidate-activity";

/**
 * Los recordatorios por WhatsApp de un negocio (spec 060). La cifra de quienes aceptaron y la lista de mensajes
 * son sólo del propietario: `enabled` evita pedirlas con otro rol.
 */
export function useWhatsAppSummary(enabled: boolean) {
  const businessId = useBusinessId();
  return useQuery({
    queryKey: queryKeys.whatsapp.summary(businessId),
    queryFn: () => data.whatsapp.summary(businessId),
    enabled,
    staleTime: 60_000,
  });
}

export function useWhatsAppMessages(enabled: boolean) {
  const businessId = useBusinessId();
  return useQuery({
    queryKey: queryKeys.whatsapp.messages(businessId),
    queryFn: () => data.whatsapp.listMessages(businessId),
    enabled,
    staleTime: 60_000,
  });
}

/** La marca de la ficha: el paciente pidió los recordatorios (o ya no los quiere). */
export function useSetWhatsAppConsent() {
  const businessId = useBusinessId();
  const queryClient = useQueryClient();
  const invalidateActivity = useInvalidateActivity();
  return useMutation({
    mutationFn: ({ clientId, enabled }: { clientId: string; enabled: boolean }) =>
      data.whatsapp.setClientConsent(businessId, clientId, enabled),
    onSuccess: (saved) => {
      queryClient.setQueryData<Client[]>(queryKeys.clients(businessId), (current) =>
        current?.map((client) => (client.id === saved.id ? saved : client)),
      );
      queryClient.setQueryData(queryKeys.client(businessId, saved.id), saved);
      void queryClient.invalidateQueries({ queryKey: queryKeys.whatsapp.summary(businessId) });
      void invalidateActivity();
    },
  });
}
