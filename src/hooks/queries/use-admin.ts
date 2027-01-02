import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { NOTICE_REFRESH_MS } from "@/lib/constants/notices";
import { data, DataError, type AdminAuditFilters } from "@/lib/data";
import type {
  AdminBusinessInput,
  AdminMemberInput,
  BillingPaidInput,
  BusinessBillingInput,
  BusinessOwnerInput,
  BusinessCategoryInput,
  PanelColorsInput,
  PaymentRemindersInput,
  PlatformAdminInput,
  PlanPricesInput,
  PlatformBankAccountsInput,
  PlatformSettingsInput,
} from "@/lib/validations/admin";
import { useSession } from "@/features/auth/use-session";
import type {
  AdminBusinessDetail,
  AdminCalendarFilters,
  AdminEmailFilter,
  AnalyticsMonth,
  AnalyticsPeriod,
  PatientsPeriod,
  Business,
  BusinessStatus,
  ClientRequiredFields,
  ISODate,
  PlanId,
} from "@/types";
import { queryKeys } from "./query-keys";

/* Panel del super admin. El backend vuelve a comprobar el rol en cada llamada. */

export const useAdminStats = () => useQuery({ queryKey: queryKeys.admin.stats, queryFn: () => data.admin.getStats() });

/** La API todavía no tiene la ruta (404, en la ventana de publicación) o no es para esta cuenta (403). */
const isPendingUnavailable = (error: unknown) => error instanceof DataError && (error.code === "not_found" || error.code === "forbidden");

/**
 * Los números del menú (spec 067). Se piden como el de la campana (spec 014, para no gastar CPU): al abrir el
 * panel, al volver a la pestaña y cada 3 minutos con la pestaña visible; y al momento cuando el super admin
 * resuelve algo. Si la API no los tiene o fallan, el menú sale sin números y sin error.
 */
export const useAdminPending = () =>
  useQuery({
    queryKey: queryKeys.admin.pending,
    queryFn: () => data.admin.getPending(),
    staleTime: 30_000,
    refetchInterval: (current) => (isPendingUnavailable(current.state.error) ? false : NOTICE_REFRESH_MS),
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: (current) => (isPendingUnavailable(current.state.error) ? false : "always"),
    retry: (count, error) => !isPendingUnavailable(error) && count < 1,
  });

/**
 * El detalle de las tarjetas de «Crecimiento del mes» (spec 042): se pide sólo con un panel abierto y vale 5
 * minutos, así que pasar de una tarjeta a otra no vuelve a pedirlo.
 */
export const useAdminGrowthDetail = (enabled: boolean) =>
  useQuery({
    queryKey: queryKeys.admin.growthDetail,
    queryFn: () => data.admin.getGrowthDetail(),
    enabled,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });

/**
 * La analítica (spec 016): la foto que prepara el cron una vez al día, de 30 o 90 días o de un mes (spec 057).
 * Cambia una vez por mañana, así que no se vuelve a pedir al volver a la pestaña; al cambiar de periodo se ve la
 * anterior mientras llega. `enabled`: con un mes elegido, la de 30 días sólo se pide para «Salud y ventas».
 */
export const useAdminAnalytics = (period: AnalyticsPeriod, options: { enabled?: boolean } = {}) =>
  useQuery({
    queryKey: queryKeys.admin.analytics(period),
    queryFn: () => data.admin.getAnalytics(period),
    enabled: options.enabled ?? true,
    staleTime: 10 * 60_000,
    refetchOnWindowFocus: false,
    placeholderData: keepPreviousData,
  });

/**
 * «Mes a mes» (spec 057): el selector «Mes» y las gráficas de los 12 meses. Como la foto, cambia una vez por
 * mañana. Si falla (con una API de antes de la 057), la página sigue sin el selector ni la pestaña: un reintento.
 */
export const useAdminAnalyticsMonths = () =>
  useQuery({
    queryKey: queryKeys.admin.analyticsMonths,
    queryFn: () => data.admin.getAnalyticsMonths(),
    staleTime: 10 * 60_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });

/** «Pacientes e ingresos» (spec 084): cambia una vez por mañana; al cambiar de periodo se ve el anterior mientras llega. */
export const useAdminAnalyticsPatients = (period: PatientsPeriod) =>
  useQuery({
    queryKey: queryKeys.admin.analyticsPatients(period),
    queryFn: () => data.admin.getAnalyticsPatients(period),
    staleTime: 10 * 60_000,
    refetchOnWindowFocus: false,
    placeholderData: keepPreviousData,
  });

/**
 * La pantalla «Base de datos» (spec 024): se calcula en la API cada vez que se pide (y la ruta tiene un
 * límite de 20 cada 15 minutos), así que sólo se vuelve a pedir con «Actualizar». `enabled`: sólo el super
 * admin principal la pide; con 403 no se reintenta.
 */
/**
 * El calendario de la plataforma (spec 035): se calcula al pedirlo. Cinco minutos de margen y sin volver a
 * pedirlo al volver a la pestaña; al cambiar de mes se ve el anterior mientras llega.
 */
export const useAdminCalendar = (from: ISODate, to: ISODate, filters: AdminCalendarFilters) =>
  useQuery({
    queryKey: queryKeys.admin.calendar(from, to, filters),
    queryFn: () => data.admin.getCalendar(from, to, filters),
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    placeholderData: keepPreviousData,
  });

/** El panel de un día o de una hora del calendario; sin `selection`, no pide nada. */
export const useAdminCalendarDay = (selection: { date: ISODate; hour: number | null } | null, filters: AdminCalendarFilters) =>
  useQuery({
    queryKey: queryKeys.admin.calendarDay(selection?.date ?? "", selection?.hour ?? null, filters),
    queryFn: () => data.admin.getCalendarDay(selection!.date, selection!.hour, filters),
    enabled: selection !== null,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });

export const useAdminDatabase = (enabled: boolean) =>
  useQuery({
    queryKey: queryKeys.admin.database,
    queryFn: () => data.admin.getDatabaseStats(),
    enabled,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    retry: (failures, error) => !(error instanceof DataError && ["forbidden", "rate_limited", "two_factor_required"].includes(error.code)) && failures < 1,
  });

export const useAdminBusinesses = () =>
  useQuery({ queryKey: queryKeys.admin.businesses, queryFn: () => data.admin.listBusinesses() });

export const useAdminBusiness = (businessId: string) =>
  useQuery({ queryKey: queryKeys.admin.business(businessId), queryFn: () => data.admin.getBusiness(businessId) });

export const useAdminCategories = () =>
  useQuery({ queryKey: queryKeys.admin.categories, queryFn: () => data.admin.listCategories() });

/** Crear o editar una categoría: también se recarga la lista pública que usan los formularios. */
export function useSaveCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: BusinessCategoryInput }) =>
      id ? data.admin.updateCategory(id, input) : data.admin.createCategory(input),
    // Sin esperar las recargas: el diálogo se cierra al responder la API.
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.categories });
    },
  });
}

export function useDeleteCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (categoryId: string) => data.admin.deleteCategory(categoryId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.categories });
    },
  });
}

export const useAdminPlanRequests = () =>
  useQuery({ queryKey: queryKeys.admin.planRequests, queryFn: () => data.admin.listPlanRequests() });

export const useAdminUsers = () => useQuery({ queryKey: queryKeys.admin.users, queryFn: () => data.admin.listUsers() });

/** Cuántas cuentas entraron cada día (spec 081). */
export const useAccountDays = () => useQuery({ queryKey: queryKeys.admin.accountDays, queryFn: () => data.admin.listAccountDays(), staleTime: 5 * 60_000 });

/** La actividad por día (spec 081). */
export const useActivityDays = () => useQuery({ queryKey: queryKeys.admin.activityDays, queryFn: () => data.admin.listActivityDays(), staleTime: 60_000 });

/** Los mensajes del WhatsApp del equipo este mes (spec 081). */
export const useWhatsAppTeamMonth = () =>
  useQuery({ queryKey: queryKeys.admin.whatsappTeamMonth, queryFn: () => data.admin.getWhatsAppTeamMonth(), staleTime: 60_000 });

/** La ficha de una cuenta (spec 072); sólo con la ficha abierta. Desactivar o cambiar la contraseña la recarga. */
export const useAdminUser = (userId: string | null) =>
  useQuery({
    queryKey: queryKeys.admin.user(userId ?? ""),
    queryFn: () => data.admin.getUser(userId!),
    enabled: Boolean(userId),
  });

export const usePlatformAdmins = () =>
  useQuery({ queryKey: queryKeys.admin.platformAdmins, queryFn: () => data.admin.listPlatformAdmins() });

/** Auditoría de la plataforma con "Cargar más". */
export const useAdminAuditFeed = (filters: Omit<AdminAuditFilters, "cursor">) =>
  useInfiniteQuery({
    queryKey: queryKeys.admin.auditLogs(filters),
    queryFn: ({ pageParam }) => data.admin.listAuditLogs({ ...filters, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });

/** Los emails de /admin → Actividad: los de «Emails de hoy», los fallidos o todos. Al cambiar de filtro se ve el anterior mientras llega. */
export const useAdminEmails = (filter: AdminEmailFilter) =>
  useQuery({ queryKey: queryKeys.admin.emails(filter), queryFn: () => data.admin.listEmails(filter), placeholderData: keepPreviousData });

/** «Descuentos por referidos» del Inicio (spec 023): los ganados y pendientes de aplicar. */
export const useReferralRewards = () =>
  useQuery({ queryKey: queryKeys.admin.referralRewards, queryFn: () => data.admin.listReferralRewards() });

/**
 * «Cobros» (spec 068): la vista de un mes. Al cambiar de mes se ve la anterior hasta que llega la nueva; `month` viaja
 * con los datos para que los textos digan el mes de lo que se ve.
 */
export const useAdminBilling = (month: AnalyticsMonth) =>
  useQuery({
    queryKey: queryKeys.admin.billing(month),
    queryFn: async () => ({ ...(await data.admin.listBillingCharges(month)), month }),
    placeholderData: keepPreviousData,
  });

/**
 * El enlace firmado del comprobante de una mensualidad, para verlo dentro de la página (spec 068). Dura 5 minutos: se
 * vuelve a pedir a los 4 si se abre otra vez, y no al volver a la pestaña, porque la foto ya está cargada.
 */
export const useBillingReceipt = (chargeId: string, receiptId: string, enabled: boolean) =>
  useQuery({
    queryKey: queryKeys.admin.billingReceipt(chargeId, receiptId),
    queryFn: () => data.admin.getBillingReceiptUrl(chargeId),
    enabled,
    staleTime: 4 * 60_000,
    gcTime: 4 * 60_000,
    refetchOnWindowFocus: false,
  });

/** Las cuentas de Agenda360 para recibir las mensualidades (spec 029): nunca vienen en la configuración pública. */
export const useBillingAccounts = () =>
  useQuery({ queryKey: queryKeys.admin.billingAccounts, queryFn: () => data.admin.getBillingAccounts() });

/** Los precios de los planes (spec 029, ampliación del 2026-10-20), para /admin → Planes. */
export const usePlanPrices = () => useQuery({ queryKey: queryKeys.admin.planPrices, queryFn: () => data.admin.getPlanPrices() });

/** Pública: la usan el registro y la pantalla de negocio suspendido. */
export const usePlatformSettings = () =>
  useQuery({ queryKey: queryKeys.platformSettings, queryFn: () => data.platform.getSettings() });

/**
 * Toda mutación de plataforma cambia métricas, listados y auditoría: se invalida el panel entero, sin
 * esperar la recarga (los diálogos se cierran al responder la API).
 */
function useAdminMutation<TVariables, TResult>(mutationFn: (variables: TVariables) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.all });
    },
  });
}

export const useCreateBusiness = () => useAdminMutation((input: AdminBusinessInput) => data.admin.createBusiness(input));

/** «Recomendado por» en la ficha (spec 023): recarga el panel (la ficha, la del otro negocio y los descuentos). */
export const useSetReferredBy = () =>
  useAdminMutation(({ businessId, referredBy }: { businessId: string; referredBy: string | null }) =>
    data.admin.setReferredBy(businessId, referredBy),
  );

/** «Marcar como aplicado» un descuento por referido (spec 023). */
export const useApplyReferralReward = () => useAdminMutation((businessId: string) => data.admin.applyReferralReward(businessId));

/** La mensualidad de un negocio (spec 029): recarga el panel (la ficha, los cobros y la actividad). */
export const useSetBusinessBilling = () =>
  useAdminMutation(({ businessId, input }: { businessId: string; input: BusinessBillingInput }) =>
    data.admin.setBusinessBilling(businessId, input),
  );

/** Los precios de los planes: recarga el panel (la mensualidad de cada ficha y la actividad). */
export const useSetPlanPrices = () => useAdminMutation((input: PlanPricesInput) => data.admin.setPlanPrices(input));

/** «Pagado», «Rechazar», «Pagado sin comprobante» y «Anular» un cobro (spec 029). */
export const useApproveBillingCharge = () => useAdminMutation((chargeId: string) => data.admin.approveBillingCharge(chargeId));
export const useRejectBillingCharge = () =>
  useAdminMutation(({ chargeId, reason }: { chargeId: string; reason: string }) => data.admin.rejectBillingCharge(chargeId, { reason }));
export const useMarkBillingChargePaid = () =>
  useAdminMutation(({ chargeId, input }: { chargeId: string; input: BillingPaidInput }) => data.admin.markBillingChargePaid(chargeId, input));
export const useVoidBillingCharge = () =>
  useAdminMutation(({ chargeId, reason }: { chargeId: string; reason: string }) => data.admin.voidBillingCharge(chargeId, { reason }));

/** Las cuentas para recibir las mensualidades: la respuesta ya trae lo guardado. */
export function useSetBillingAccounts() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: PlatformBankAccountsInput) => data.admin.setBillingAccounts(input),
    onSuccess: (saved) => {
      queryClient.setQueryData(queryKeys.admin.billingAccounts, saved);
      void queryClient.invalidateQueries({ queryKey: ["admin", "audit-logs"] });
    },
  });
}

export const useSetBusinessStatus = () =>
  useAdminMutation(({ businessId, status }: { businessId: string; status: BusinessStatus }) =>
    data.admin.setBusinessStatus(businessId, status),
  );

export const useChangeBusinessPlan = () =>
  useAdminMutation(({ businessId, plan }: { businessId: string; plan: PlanId }) =>
    data.admin.changeBusinessPlan(businessId, plan),
  );

export const useSetMaxProfessionals = () =>
  useAdminMutation(({ businessId, maxProfessionals }: { businessId: string; maxProfessionals: number | null }) =>
    data.admin.setMaxProfessionals(businessId, maxProfessionals),
  );

/**
 * Datos obligatorios del paciente de un negocio. También se recarga el negocio en sí: al entrar en él
 * («Gestionar negocio»), el formulario del paciente ya pide los nuevos.
 */
export function useSetClientRequiredFields() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ businessId, fields }: { businessId: string; fields: ClientRequiredFields }) =>
      data.admin.setClientRequiredFields(businessId, fields),
    onSuccess: (business) => onBusinessSettingSaved(queryClient, business),
  });
}

/** La tarjeta de fidelización en un negocio (spec 052; como los datos obligatorios: se recarga también el negocio). */
export function useSetLoyaltyAllowed() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ businessId, enabled }: { businessId: string; enabled: boolean }) => data.admin.setLoyaltyAllowed(businessId, enabled),
    onSuccess: (business) => onBusinessSettingSaved(queryClient, business),
  });
}

/** Citas con varios pacientes en un negocio (como los datos obligatorios: se recarga también el negocio). */
export function useSetMultiClientAppointments() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ businessId, enabled }: { businessId: string; enabled: boolean }) =>
      data.admin.setMultiClientAppointments(businessId, enabled),
    onSuccess: (business) => onBusinessSettingSaved(queryClient, business),
  });
}

/** Los recordatorios por WhatsApp en un negocio (spec 060), como las citas con varios pacientes. */
export function useSetWhatsAppReminders() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ businessId, enabled }: { businessId: string; enabled: boolean }) => data.admin.setWhatsAppReminders(businessId, enabled),
    onSuccess: (business) => onBusinessSettingSaved(queryClient, business),
  });
}

/** El estado del número de WhatsApp (spec 060): lo guarda el cron cada 10 minutos. */
export const useWhatsAppStatus = () =>
  useQuery({ queryKey: queryKeys.admin.whatsapp, queryFn: () => data.admin.getWhatsAppStatus(), staleTime: 60_000 });

/** Los avisos por WhatsApp al equipo en un negocio (spec 071), como los recordatorios por WhatsApp. */
export function useSetWhatsAppTeam() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ businessId, enabled }: { businessId: string; enabled: boolean }) => data.admin.setWhatsAppTeam(businessId, enabled),
    onSuccess: (business) => {
      onBusinessSettingSaved(queryClient, business);
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.whatsappTeam });
    },
  });
}

/** Mientras se espera al cron (el código, vincular o desvincular), el estado se consulta cada 5 segundos. */
const WAITING_STATES = new Set(["link_requested", "pairing", "unlink_requested"]);

/** El chip del WhatsApp del equipo (spec 071): lo cambia la pasada del cron (cada 10 minutos). */
export const useWhatsAppTeamStatus = () =>
  useQuery({
    queryKey: queryKeys.admin.whatsappTeam,
    queryFn: () => data.admin.getWhatsAppTeamStatus(),
    staleTime: 30_000,
    refetchInterval: (query) => (WAITING_STATES.has(query.state.data?.state ?? "") ? 5_000 : false),
  });

/** El chip envía y lee cada 10 minutos: con la página abierta, los chats se vuelven a pedir cada 2. */
const CHATS_REFRESH_MS = 2 * 60_000;

/** Los mensajes del WhatsApp del equipo como un chat (spec 074): la lista y una conversación. */
export const useWhatsAppTeamChats = () =>
  useQuery({
    queryKey: queryKeys.admin.whatsappTeamChats,
    queryFn: () => data.admin.listWhatsAppTeamChats(),
    refetchInterval: CHATS_REFRESH_MS,
  });

export const useWhatsAppTeamChat = (professionalId: string | null) =>
  useQuery({
    queryKey: queryKeys.admin.whatsappTeamChat(professionalId ?? ""),
    queryFn: () => data.admin.getWhatsAppTeamChat(professionalId!),
    enabled: Boolean(professionalId),
    refetchInterval: CHATS_REFRESH_MS,
  });

/** Pedir que se vincule el chip, o desvincularlo: la respuesta es el estado nuevo. */
export function useLinkWhatsAppTeam() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (phone: string) => data.admin.linkWhatsAppTeam(phone),
    onSuccess: (status) => queryClient.setQueryData(queryKeys.admin.whatsappTeam, status),
  });
}

export function useUnlinkWhatsAppTeam() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => data.admin.unlinkWhatsAppTeam(),
    onSuccess: (status) => queryClient.setQueryData(queryKeys.admin.whatsappTeam, status),
  });
}

/** Los negocios sin empezar y a los cuántos días se avisa (spec 082). Con una API anterior falla y no sale nada. */
export const useStalledNotice = () =>
  useQuery({ queryKey: queryKeys.admin.stalledNotice, queryFn: () => data.admin.getStalledNotice(), retry: false });

export function useSetStalledNotice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (days: number) => data.admin.setStalledNotice(days),
    onSuccess: (notice) => queryClient.setQueryData(queryKeys.admin.stalledNotice, notice),
  });
}

/** «Pedir el comprobante de pago» de un negocio (spec 039), como las citas con varios pacientes. */
export function useSetPaymentReminders() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ businessId, input }: { businessId: string; input: PaymentRemindersInput }) => data.admin.setPaymentReminders(businessId, input),
    onSuccess: (business) => onBusinessSettingSaved(queryClient, business),
  });
}

/**
 * Un ajuste del negocio que sólo cambia el super admin: la ficha ya muestra lo guardado (sin «cambios
 * sin guardar» mientras recarga la actividad) y, al entrar en él («Gestionar negocio»), el panel ya lo usa.
 */
function onBusinessSettingSaved(queryClient: ReturnType<typeof useQueryClient>, business: Business) {
  queryClient.setQueryData<AdminBusinessDetail | null>(queryKeys.admin.business(business.id), (current) =>
    current ? { ...current, business } : current,
  );
  queryClient.setQueryData(queryKeys.business(business.id), business);
  void queryClient.invalidateQueries({ queryKey: queryKeys.admin.all });
}

/**
 * Sin esperar a recargar el panel: la ficha del negocio eliminado mostraría "no encontrado"
 * antes de que la página salga de ella.
 */
export function useDeleteBusiness() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ businessId, confirmName }: { businessId: string; confirmName: string }) =>
      data.admin.deleteBusiness(businessId, { confirmName }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.all });
    },
  });
}

export const useSetUserActive = () =>
  useAdminMutation(({ userId, isActive }: { userId: string; isActive: boolean }) =>
    data.admin.setUserActive(userId, isActive),
  );

export const useApprovePlanRequest = () => useAdminMutation((requestId: string) => data.admin.approvePlanRequest(requestId));

export const useRejectPlanRequest = () =>
  useAdminMutation(({ requestId, reason }: { requestId: string; reason: string }) =>
    data.admin.rejectPlanRequest(requestId, { reason }),
  );

/** El super admin cambia la categoría de un negocio desde su ficha. */
export const useUpdateBusinessCategory = () =>
  useAdminMutation(({ businessId, category }: { businessId: string; category: string }) =>
    data.businesses.update(businessId, { category }),
  );

export const useSetUserPassword = () =>
  useAdminMutation(({ userId, password }: { userId: string; password: string }) =>
    data.admin.setUserPassword(userId, { password }),
  );

export const useAddPlatformAdmin = () => useAdminMutation((input: PlatformAdminInput) => data.admin.addPlatformAdmin(input));

export const useAddBusinessMember = () =>
  useAdminMutation(({ businessId, input }: { businessId: string; input: AdminMemberInput }) =>
    data.admin.addBusinessMember(businessId, input),
  );

export const useAssignBusinessOwner = () =>
  useAdminMutation(({ businessId, input }: { businessId: string; input: BusinessOwnerInput }) =>
    data.admin.assignBusinessOwner(businessId, input),
  );

/** Guarda los colores del panel del super admin y refresca la sesión: el panel cambia al momento (spec 007). */
export function useUpdatePanelColors() {
  const { refresh } = useSession();
  return useMutation({
    mutationFn: (input: PanelColorsInput) => data.admin.updatePanelColors(input),
    onSuccess: () => refresh(),
  });
}

export function useUpdatePlatformSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: PlatformSettingsInput) => data.admin.updateSettings(input),
    onSuccess: (settings) => {
      queryClient.setQueryData(queryKeys.platformSettings, settings);
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.all });
    },
  });
}
