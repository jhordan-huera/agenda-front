import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useBusinessId, useSession } from "@/features/auth/use-session";
import { usePermissions } from "@/features/auth/use-permissions";
import { data } from "@/lib/data";
import type { FirstSteps } from "@/types";
import { useCurrentBusiness } from "./use-account";
import { queryKeys } from "./query-keys";

/** Pasados estos días, un negocio ya no es nuevo: no se vuelve a pedir la lista en cada visita. */
const NEW_BUSINESS_DAYS = 90;
const CLOSED: FirstSteps = { open: false, steps: [] };

/**
 * «Primeros pasos» (spec 082): sólo en un negocio nuevo y a quien lo gestiona. Con una API anterior, o si falla, no hay lista.
 */
export function useFirstSteps() {
  const businessId = useBusinessId();
  const { can } = usePermissions();
  const { data: business } = useCurrentBusiness();
  const [openedAt] = useState(() => Date.now());
  const recent = business !== undefined && business !== null && openedAt - Date.parse(business.createdAt) < NEW_BUSINESS_DAYS * 86_400_000;
  return useQuery({
    queryKey: queryKeys.firstSteps(businessId),
    queryFn: () => data.businesses.getFirstSteps(businessId).catch(() => CLOSED),
    enabled: Boolean(businessId) && recent && can("business.manage"),
  });
}

/** Anota que ya compartió el enlace, si la lista lo espera. El super admin en modo soporte no cuenta. Si falla, no pasa nada. */
export function useMarkLinkShared(): () => void {
  const businessId = useBusinessId();
  const { session } = useSession();
  const queryClient = useQueryClient();
  const { data: list } = useFirstSteps();
  const waiting = !session?.support && list?.open === true && list.steps.some((step) => step.key === "link" && !step.done);
  const { mutate } = useMutation({
    mutationFn: () => data.businesses.markLinkShared(businessId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.firstSteps(businessId) }),
  });
  return () => {
    if (waiting) mutate();
  };
}

export function useCloseFirstSteps() {
  const businessId = useBusinessId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => data.businesses.closeFirstSteps(businessId),
    onSuccess: () => queryClient.setQueryData<FirstSteps>(queryKeys.firstSteps(businessId), CLOSED),
  });
}
