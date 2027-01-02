import { api } from "@/lib/api/client";
import type {
  AdminAuditLog,
  AdminBillingList,
  AdminEmailFilter,
  AdminBusinessBilling,
  AdminBusinessDetail,
  AdminBusinessCategory,
  AdminBusinessReferrals,
  AdminBusinessSummary,
  AdminCalendar,
  AdminCalendarDay,
  AdminGrowthDetail,
  AdminPending,
  AdminPlanRequest,
  AdminUserDetail,
  AccountDay,
  ActivityDay,
  AdminUserSummary,
  AnalyticsMonths,
  AnalyticsSnapshot,
  PatientsAnalytics,
  Appointment,
  AppointmentSeriesCreated,
  AppointmentSeriesPreview,
  AppointmentsToClose,
  AppointmentsToCloseCount,
  AuditLogPage,
  BankAccount,
  BillingCharge,
  BillingReceiptUpload,
  BusinessBilling,
  CloseAllResult,
  DatabaseStats,
  ImageUpload,
  PaymentReceipt,
  PaymentReceiptUpload,
  PublicAppointment,
  PublicAppointmentResult,
  PublicControlReminder,
  PublicSurvey,
  PublicWaitlistEntry,
  SurveySummary,
  WaitlistEntry,
  PublicPayment,
  BlockedTime,
  BookingConfirmation,
  Business,
  BusinessCategoryInfo,
  BusinessReferrals,
  CalendarFeed,
  Client,
  ClientLoyalty,
  ControlReminder,
  LoyaltyBenefit,
  LoyaltyMember,
  LoyaltyProgram,
  LoyaltyReward,
  LoyaltySummary,
  PatientAccount,
  PatientCard,
  PatientResetLink,
  PatientInvite,
  ScanResult,
  ClientActivity,
  PendingPaymentsSummary,
  ClientImportResult,
  ClinicalNote,
  ClinicalProfile,
  ClinicalAttachment,
  ClinicalAttachmentUpload,
  ClinicalRecord,
  ClinicalTemplate,
  DataExportAppointment,
  DataExportSurvey,
  DataExportWaitlistEntry,
  DataExportClient,
  DataExportClinicalPage,
  DataExportPage,
  DataExportSummary,
  EmailNotification,
  PlanPrices,
  PlanUsage,
  PlatformSettings,
  BrandColors,
  PlatformStats,
  Professional,
  PublicBusinessProfile,
  PublicCalendarFeed,
  ReferralReward,
  Schedule,
  Service,
  Subscription,
  TeamMember,
  TelegramLinkCode,
  TelegramStatus,
  User,
  PlatformAdmin,
  PanelNoticePage,
  PushConfig,
  PushDevice,
  WhatsAppMessage,
  WhatsAppStatus,
  ProspectOptions,
  ProspectsFile,
  ProspectsSheet,
  WhatsAppTeamChat,
  WhatsAppTeamMonth,
  WhatsAppTeamConversation,
  WhatsAppTeamStatus,
  WhatsAppSummary,
  FirstSteps,
  StalledNotice,
} from "@/types";
import { DataError } from "./errors";
import type { AdminCreateBusinessResult, DataRepository, NoticeRepository } from "./repository";

/**
 * Implementación de la capa de datos sobre la API REST de agenda-backend.
 * Las rutas de un negocio cuelgan de /businesses/:businessId; la API comprueba en cada
 * petición que la sesión pertenece al negocio y que su rol tiene permiso.
 */
const business = (businessId: string) => `/businesses/${encodeURIComponent(businessId)}`;
const id = (value: string) => encodeURIComponent(value);
/** La ficha de un profesional: Telegram y su calendario (spec 062). */
const agenda = (businessId: string, professionalId: string) => `${business(businessId)}/professionals/${id(professionalId)}`;

export const apiRepository: DataRepository = {
  users: {
    getById: (userId) => api.get<User | null>(`/users/${id(userId)}`),
    update: (userId, input) => api.put<User>(`/users/${id(userId)}`, input),
  },

  businesses: {
    getById: (businessId) => api.get<Business | null>(business(businessId)),
    create: (input) => api.post<Business>("/businesses", input),
    update: (businessId, input) => api.patch<Business>(business(businessId), input),
    isSlugAvailable: async (slug, excludeBusinessId) =>
      (await api.get<{ available: boolean }>("/businesses/slug-availability", { slug, exclude: excludeBusinessId }))
        .available,
    getReferrals: (businessId) => api.get<BusinessReferrals>(`${business(businessId)}/referrals`),
    getFirstSteps: (businessId) => api.get<FirstSteps>(`${business(businessId)}/first-steps`),
    markLinkShared: (businessId) => api.post<{ ok: true }>(`${business(businessId)}/first-steps/link`),
    closeFirstSteps: (businessId) => api.post<{ ok: true }>(`${business(businessId)}/first-steps/close`),
  },

  professionals: {
    list: (businessId) => api.get<Professional[]>(`${business(businessId)}/professionals`),
    create: (businessId, input) => api.post<Professional>(`${business(businessId)}/professionals`, input),
    update: (businessId, professionalId, input) =>
      api.put<Professional>(`${business(businessId)}/professionals/${id(professionalId)}`, input),
    setCalendarInvites: (businessId, professionalId, calendarInvites) =>
      api.patch<Professional>(`${business(businessId)}/professionals/${id(professionalId)}/calendar-invites`, { calendarInvites }),
    remove: (businessId, professionalId) => api.delete(`${business(businessId)}/professionals/${id(professionalId)}`),
  },

  team: {
    list: (businessId) => api.get<TeamMember[]>(`${business(businessId)}/team`),
    updateRole: (businessId, userId, role) => api.patch<void>(`${business(businessId)}/team/${id(userId)}`, { role }),
    remove: (businessId, userId) => api.delete(`${business(businessId)}/team/${id(userId)}`),
    setClinicalAccess: (businessId, userId, access) =>
      api.patch<void>(`${business(businessId)}/team/${id(userId)}/clinical-access`, { access }),
  },

  subscriptions: {
    get: (businessId) => api.get<Subscription | null>(`${business(businessId)}/subscription`),
    getUsage: (businessId) => api.get<PlanUsage>(`${business(businessId)}/subscription/usage`),
  },

  billing: {
    get: (businessId) => api.get<BusinessBilling>(`${business(businessId)}/billing`),
    requestReceiptUpload: (businessId, chargeId, input) =>
      api.post<BillingReceiptUpload>(`${business(businessId)}/billing/charges/${id(chargeId)}/receipt`, input),
    completeReceiptUpload: (businessId, chargeId, receiptId) =>
      api.post<BillingCharge>(`${business(businessId)}/billing/charges/${id(chargeId)}/receipt/${id(receiptId)}/complete`),
    getReceiptUrl: (businessId, chargeId) => api.get<{ url: string }>(`${business(businessId)}/billing/charges/${id(chargeId)}/receipt`),
  },

  clients: {
    list: (businessId) => api.get<Client[]>(`${business(businessId)}/clients`),
    getById: (businessId, clientId) => api.get<Client | null>(`${business(businessId)}/clients/${id(clientId)}`),
    activity: (businessId) => api.get<ClientActivity[]>(`${business(businessId)}/clients/activity`),
    create: (businessId, input) => api.post<Client>(`${business(businessId)}/clients`, input),
    update: (businessId, clientId, input) => api.put<Client>(`${business(businessId)}/clients/${id(clientId)}`, input),
    remove: (businessId, clientId) => api.delete(`${business(businessId)}/clients/${id(clientId)}`),
    confirmClaim: (businessId, clientId, input) =>
      api.post<Client>(`${business(businessId)}/clients/${id(clientId)}/confirm-claim`, input),
    importMany: (businessId, input) => api.post<ClientImportResult>(`${business(businessId)}/clients/import`, input),
  },

  clinicalRecords: {
    listTemplates: (businessId, includeInactive) =>
      api.get<ClinicalTemplate[]>(`${business(businessId)}/clinical-templates`, includeInactive ? { all: "1" } : undefined),
    getTemplate: (businessId, templateId) =>
      api.get<ClinicalTemplate>(`${business(businessId)}/clinical-templates/${id(templateId)}`),
    createTemplate: (businessId, input) => api.post<ClinicalTemplate>(`${business(businessId)}/clinical-templates`, input),
    updateTemplate: (businessId, templateId, input) =>
      api.put<ClinicalTemplate>(`${business(businessId)}/clinical-templates/${id(templateId)}`, input),
    setTemplateActive: (businessId, templateId, active) =>
      api.patch<ClinicalTemplate>(`${business(businessId)}/clinical-templates/${id(templateId)}/active`, { active }),
    setDefaultTemplate: (businessId, templateId) =>
      api.put<ClinicalTemplate>(`${business(businessId)}/clinical-default-template`, { templateId }),
    requestAttachmentUpload: (businessId, clientId, input) =>
      api.post<ClinicalAttachmentUpload>(`${business(businessId)}/clients/${id(clientId)}/clinical-record/attachments`, input),
    completeAttachmentUpload: (businessId, attachmentId) =>
      api.post<ClinicalAttachment>(`${business(businessId)}/clinical-attachments/${id(attachmentId)}/complete`),
    getAttachmentUrl: (businessId, attachmentId) =>
      api.get<{ url: string }>(`${business(businessId)}/clinical-attachments/${id(attachmentId)}/url`),
    get: (businessId, clientId) =>
      api.get<ClinicalRecord>(`${business(businessId)}/clients/${id(clientId)}/clinical-record`),
    saveProfile: (businessId, clientId, input) =>
      api.put<ClinicalProfile>(`${business(businessId)}/clients/${id(clientId)}/clinical-record/profile`, input),
    addNote: (businessId, clientId, input) =>
      api.post<ClinicalNote>(`${business(businessId)}/clients/${id(clientId)}/clinical-record/notes`, input),
    addAddendum: (businessId, noteId, input) =>
      api.post<ClinicalNote>(`${business(businessId)}/clinical-notes/${id(noteId)}/addenda`, input),
    changeNoteDate: (businessId, noteId, input) =>
      api.patch<ClinicalNote>(`${business(businessId)}/clinical-notes/${id(noteId)}/date`, input),
  },

  dataExport: {
    summary: (businessId) => api.get<DataExportSummary>(`${business(businessId)}/export`),
    clients: (businessId, cursor) => api.get<DataExportPage<DataExportClient>>(`${business(businessId)}/export/clients`, { cursor }),
    appointments: (businessId, cursor) =>
      api.get<DataExportPage<DataExportAppointment>>(`${business(businessId)}/export/appointments`, { cursor }),
    waitlist: (businessId, cursor) =>
      api.get<DataExportPage<DataExportWaitlistEntry>>(`${business(businessId)}/export/waitlist`, { cursor }),
    surveys: (businessId, cursor) => api.get<DataExportPage<DataExportSurvey>>(`${business(businessId)}/export/surveys`, { cursor }),
    clinical: (businessId, cursor) => api.get<DataExportClinicalPage>(`${business(businessId)}/export/clinical`, { cursor }),
    attachmentUrl: (businessId, attachmentId) =>
      api.post<{ url: string }>(`${business(businessId)}/export/attachments/${id(attachmentId)}`),
  },

  services: {
    list: (businessId) => api.get<Service[]>(`${business(businessId)}/services`),
    create: (businessId, input) => api.post<Service>(`${business(businessId)}/services`, input),
    update: (businessId, serviceId, input) =>
      api.put<Service>(`${business(businessId)}/services/${id(serviceId)}`, input),
    remove: (businessId, serviceId) => api.delete(`${business(businessId)}/services/${id(serviceId)}`),
  },

  appointments: {
    getById: (businessId, appointmentId) =>
      api.get<Appointment | null>(`${business(businessId)}/appointments/${id(appointmentId)}`),
    list: (businessId, filters = {}) =>
      api.get<Appointment[]>(`${business(businessId)}/appointments`, {
        from: filters.from,
        to: filters.to,
        clientId: filters.clientId,
      }),
    create: (businessId, input) => api.post<Appointment>(`${business(businessId)}/appointments`, input),
    update: (businessId, appointmentId, input) =>
      api.put<Appointment>(`${business(businessId)}/appointments/${id(appointmentId)}`, input),
    updateStatus: (businessId, appointmentId, status, notify = true, options = {}) =>
      api.patch<Appointment>(`${business(businessId)}/appointments/${id(appointmentId)}/status`, {
        status,
        notify,
        ...(options.onlyIfOpen && { onlyIfOpen: true }),
        ...(options.cancel && { cancel: options.cancel }),
      }),
    correctStatus: (businessId, appointmentId, input) =>
      api.post<Appointment>(`${business(businessId)}/appointments/${id(appointmentId)}/correct-status`, input),
    listToClose: (businessId, cursor) =>
      api.get<AppointmentsToClose>(`${business(businessId)}/appointments/to-close`, { cursor }),
    countToClose: (businessId) => api.get<AppointmentsToCloseCount>(`${business(businessId)}/appointments/to-close/count`),
    closeAll: (businessId, input) => api.post<CloseAllResult>(`${business(businessId)}/appointments/close-all`, input),
    previewSeries: (businessId, input) =>
      api.post<AppointmentSeriesPreview>(`${business(businessId)}/appointment-series/preview`, input),
    createSeries: (businessId, input) => api.post<AppointmentSeriesCreated>(`${business(businessId)}/appointment-series`, input),
    cancelFollowing: (businessId, appointmentId, notify, cancel) =>
      api.post<{ cancelled: Appointment[] }>(`${business(businessId)}/appointments/${id(appointmentId)}/cancel-following`, {
        notify,
        cancel,
      }),
    logWhatsAppNotice: (businessId, appointmentId, kind, clientId) =>
      api.post<void>(`${business(businessId)}/appointments/${id(appointmentId)}/whatsapp-notice`, { kind, clientId }),
    setArrival: (businessId, appointmentId, arrived) =>
      api.patch<Appointment>(`${business(businessId)}/appointments/${id(appointmentId)}/arrival`, { arrived }),
    setPaid: (businessId, appointmentId, paid) =>
      api.patch<Appointment>(`${business(businessId)}/appointments/${id(appointmentId)}/payment`, { paid }),
    pendingPaymentsSummary: (businessId) => api.get<PendingPaymentsSummary>(`${business(businessId)}/pending-payments/summary`),
    payPending: (businessId, clientId, appointmentIds) =>
      api.post<{ paid: number }>(`${business(businessId)}/clients/${id(clientId)}/pending-payments/pay`, { appointmentIds }),
    listReceipts: (businessId, appointmentId) =>
      api.get<PaymentReceipt[]>(`${business(businessId)}/appointments/${id(appointmentId)}/receipts`),
    getReceiptUrl: (businessId, receiptId) =>
      api.get<{ url: string }>(`${business(businessId)}/payment-receipts/${id(receiptId)}/url`),
  },

  schedules: {
    list: (businessId) => api.get<Schedule[]>(`${business(businessId)}/schedules`),
    saveWeek: (businessId, professionalId, days) =>
      api.put<Schedule[]>(`${business(businessId)}/professionals/${id(professionalId)}/schedule`, days),
  },

  blockedTimes: {
    list: (businessId) => api.get<BlockedTime[]>(`${business(businessId)}/blocked-times`),
    create: (businessId, input) => api.post<BlockedTime>(`${business(businessId)}/blocked-times`, input),
    remove: (businessId, blockedTimeId) => api.delete(`${business(businessId)}/blocked-times/${id(blockedTimeId)}`),
  },

  notifications: {
    list: (businessId) => api.get<EmailNotification[]>(`${business(businessId)}/notifications`),
  },

  auditLogs: {
    list: (businessId, filters = {}) => api.get<AuditLogPage>(`${business(businessId)}/audit-logs`, { ...filters }),
  },

  publicBooking: {
    getProfile: (slug, fresh) =>
      api.get<PublicBusinessProfile | null>(`/public/businesses/${id(slug)}`, fresh ? { al: String(Date.now()) } : undefined),
    book: (slug, input, captchaToken) =>
      api.post<BookingConfirmation>(`/public/businesses/${id(slug)}/bookings`, { ...input, captchaToken }),
    getCaptchaSiteKey: async () => (await api.get<{ siteKey: string | null }>("/public/captcha")).siteKey,
    getPayment: (token) => api.get<PublicPayment>(`/public/payments/${id(token)}`),
    setPayAtVisit: (token, atVisit) => api.post<PublicPayment>(`/public/payments/${id(token)}/at-visit`, { atVisit }),
    requestReceiptUpload: (token, input) => api.post<PaymentReceiptUpload>(`/public/payments/${id(token)}/receipts`, input),
    completeReceiptUpload: (token, receiptId) =>
      api.post<PaymentReceipt>(`/public/payments/${id(token)}/receipts/${id(receiptId)}/complete`),
    getAppointment: (token) => api.get<PublicAppointment>(`/public/appointments/${id(token)}`),
    confirmAppointment: (token) => api.post<PublicAppointmentResult>(`/public/appointments/${id(token)}/confirm`),
    cancelAppointment: (token, input) => api.post<PublicAppointmentResult>(`/public/appointments/${id(token)}/cancel`, input ?? {}),
    joinWaitlist: (slug, input, captchaToken) =>
      api.post<{ until: string }>(`/public/businesses/${id(slug)}/waitlist`, { ...input, captchaToken }),
    getWaitlistEntry: (token) => api.get<PublicWaitlistEntry>(`/public/waitlist/${id(token)}`),
    leaveWaitlist: (token) => api.post<{ closed: true }>(`/public/waitlist/${id(token)}/leave`),
    getSurvey: (token) => api.get<PublicSurvey>(`/public/surveys/${id(token)}`),
    answerSurvey: (token, input) => api.post<PublicSurvey>(`/public/surveys/${id(token)}`, input),
    surveyOptOut: (token) => api.post<{ optedOut: true }>(`/public/surveys/${id(token)}/opt-out`),
    getControlReminder: (token) => api.get<PublicControlReminder>(`/public/control-reminders/${id(token)}`),
    controlReminderOptOut: (token) => api.post<{ optedOut: true }>(`/public/control-reminders/${id(token)}/opt-out`),
  },

  surveys: {
    summary: (businessId, filters) => api.get<SurveySummary>(`${business(businessId)}/surveys`, filters),
  },

  controlReminders: {
    list: (businessId, clientId) => api.get<ControlReminder[]>(`${business(businessId)}/control-reminders`, { clientId }),
    remove: (businessId, appointmentId) =>
      api.post<{ removed: true }>(`${business(businessId)}/control-reminders/${id(appointmentId)}/remove`),
  },

  loyalty: {
    program: (businessId) => api.get<LoyaltyProgram>(`${business(businessId)}/loyalty`),
    saveProgram: (businessId, input) => api.put<LoyaltyProgram>(`${business(businessId)}/loyalty`, input),
    benefits: (businessId) => api.get<LoyaltyBenefit[]>(`${business(businessId)}/loyalty/benefits`),
    createBenefit: (businessId, input) => api.post<LoyaltyBenefit>(`${business(businessId)}/loyalty/benefits`, input),
    updateBenefit: (businessId, benefitId, input) =>
      api.put<LoyaltyBenefit>(`${business(businessId)}/loyalty/benefits/${id(benefitId)}`, input),
    deleteBenefit: (businessId, benefitId) =>
      api.delete<{ archived: boolean }>(`${business(businessId)}/loyalty/benefits/${id(benefitId)}`),
    members: (businessId) => api.get<LoyaltyMember[]>(`${business(businessId)}/loyalty/members`),
    rewards: (businessId, filters = {}) => api.get<LoyaltyReward[]>(`${business(businessId)}/loyalty/rewards`, { ...filters }),
    summary: (businessId) => api.get<LoyaltySummary>(`${business(businessId)}/loyalty/summary`),
    redeem: (businessId, rewardId, appointmentId) =>
      api.post<LoyaltyReward>(`${business(businessId)}/loyalty/rewards/${id(rewardId)}/redeem`, { appointmentId }),
    clientLoyalty: (businessId, clientId) => api.get<ClientLoyalty>(`${business(businessId)}/clients/${id(clientId)}/loyalty`),
    scan: (businessId, token) => api.post<ScanResult>(`${business(businessId)}/scan`, { token }),
    link: (businessId, input) => api.post<ScanResult>(`${business(businessId)}/scan/link`, input),
    newClient: (businessId, input) => api.post<ScanResult>(`${business(businessId)}/scan/new-client`, input),
    complete: (businessId, input) => api.post<ScanResult>(`${business(businessId)}/scan/complete`, input),
    resetLink: (businessId, clientId) =>
      api.post<PatientResetLink>(`${business(businessId)}/clients/${id(clientId)}/patient-reset-link`),
    unlink: (businessId, clientId) => api.post<{ unlinked: true }>(`${business(businessId)}/clients/${id(clientId)}/patient-unlink`),
  },

  patient: {
    config: () => api.get<{ captchaSiteKey: string | null }>("/patient/config"),
    invite: (slug) => api.get<PatientInvite>(`/patient/invite/${encodeURIComponent(slug)}`),
    signup: (input) => api.post<PatientAccount>("/patient/signup", input),
    login: (input) => api.post<PatientAccount>("/patient/login", input),
    logout: () => api.post<void>("/patient/logout"),
    logoutEverywhere: () => api.post<void>("/patient/logout-all"),
    me: () => api.get<PatientAccount>("/patient/me"),
    cards: () => api.get<PatientCard[]>("/patient/cards"),
    newQr: () => api.post<PatientAccount>("/patient/qr"),
    changePassword: (input) => api.put<void>("/patient/password", input),
    deleteAccount: (password) => api.delete<void>("/patient/account", { password }),
    resetInfo: (token) => api.get<{ valid: boolean; firstName: string | null }>(`/patient/reset/${id(token)}`),
    resetPassword: (token, password) => api.post<PatientAccount>(`/patient/reset/${id(token)}`, { password }),
  },

  waitlist: {
    list: (businessId) => api.get<WaitlistEntry[]>(`${business(businessId)}/waitlist`),
    add: (businessId, input) => api.post<WaitlistEntry>(`${business(businessId)}/waitlist`, input),
    close: (businessId, entryId, reason) =>
      api.post<{ closed: true }>(`${business(businessId)}/waitlist/${id(entryId)}/close`, { reason }),
  },

  images: {
    requestUpload: (input) => api.post<ImageUpload>("/images", input),
  },

  platform: {
    getSettings: () => api.get<PlatformSettings>("/public/platform-settings"),
    listCategories: () => api.get<BusinessCategoryInfo[]>("/public/categories"),
    // 404: el código no existe o su negocio está suspendido (o la API aún no tiene la ruta): sin nombre.
    getReferrer: (code) =>
      api.get<{ name: string }>(`/public/referrals/${id(code)}`).catch((error: unknown) => {
        if (error instanceof DataError && error.code === "not_found") return null;
        throw error;
      }),
  },

  admin: {
    getStats: () => api.get<PlatformStats>("/admin/stats"),
    getPending: () => api.get<AdminPending>("/admin/pending"),
    getGrowthDetail: () => api.get<AdminGrowthDetail>("/admin/growth"),
    getAnalytics: (period) =>
      api
        .get<{ snapshot: AnalyticsSnapshot | null }>("/admin/analytics", "month" in period ? { month: period.month } : { days: period.days })
        .then((result) => result.snapshot),
    getAnalyticsMonths: () => api.get<AnalyticsMonths>("/admin/analytics/months"),
    getAnalyticsPatients: (period) =>
      api.get<{ patients: PatientsAnalytics | null }>("/admin/analytics/patients", { period }).then((result) => result.patients),
    getCalendar: (from, to, filters) => api.get<AdminCalendar>("/admin/calendar", { from, to, ...filters }),
    getCalendarDay: (date, hour, filters) => api.get<AdminCalendarDay>("/admin/calendar/day", { date, hour, ...filters }),
    getDatabaseStats: () => api.get<DatabaseStats>("/admin/database"),
    listBusinesses: () => api.get<AdminBusinessSummary[]>("/admin/businesses"),
    getBusiness: (businessId) => api.get<AdminBusinessDetail | null>(`/admin/businesses/${id(businessId)}`),
    createBusiness: (input) => api.post<AdminCreateBusinessResult>("/admin/businesses", input),
    setBusinessStatus: (businessId, status) =>
      api.patch<Business>(`/admin/businesses/${id(businessId)}/status`, { status }),
    changeBusinessPlan: (businessId, plan) =>
      api.put<Subscription>(`/admin/businesses/${id(businessId)}/plan`, { plan }),
    setMaxProfessionals: (businessId, maxProfessionals) =>
      api.put<Subscription>(`/admin/businesses/${id(businessId)}/max-professionals`, { maxProfessionals }),
    setClientRequiredFields: (businessId, fields) =>
      api.put<Business>(`/admin/businesses/${id(businessId)}/client-required-fields`, fields),
    setLoyaltyAllowed: (businessId, enabled) =>
      api.put<Business>(`/admin/businesses/${id(businessId)}/loyalty-allowed`, { enabled }),
    setMultiClientAppointments: (businessId, enabled) =>
      api.put<Business>(`/admin/businesses/${id(businessId)}/multi-client-appointments`, { enabled }),
    setWhatsAppReminders: (businessId, enabled) =>
      api.put<Business>(`/admin/businesses/${id(businessId)}/whatsapp-reminders`, { enabled }),
    getWhatsAppStatus: () => api.get<WhatsAppStatus>("/admin/whatsapp"),
    setWhatsAppTeam: (businessId, enabled) => api.put<Business>(`/admin/businesses/${id(businessId)}/whatsapp-team`, { enabled }),
    getWhatsAppTeamStatus: () => api.get<WhatsAppTeamStatus>("/admin/whatsapp-team"),
    linkWhatsAppTeam: (phone) => api.post<WhatsAppTeamStatus>("/admin/whatsapp-team/link", { phone }),
    unlinkWhatsAppTeam: () => api.post<WhatsAppTeamStatus>("/admin/whatsapp-team/unlink"),
    getProspects: () => api.get<ProspectsSheet | ProspectsFile | null>("/admin/prospects"),
    changeProspectsSheet: (ops) => api.post<ProspectsSheet>("/admin/prospects/changes", { ops }),
    getProspectsSheetCode: (update) => api.post<{ code: string }>("/admin/prospects/sheet/code", update ? { update } : undefined),
    updateProspectsSheetStatuses: () => api.post<ProspectsSheet>("/admin/prospects/sheet/statuses"),
    connectProspectsSheet: (input) => api.post<ProspectsSheet>("/admin/prospects/sheet", input),
    disconnectProspectsSheet: () => api.delete("/admin/prospects/sheet"),
    listProspectOptOuts: () => api.get<string[]>("/admin/prospects/opt-outs"),
    getProspectOptions: () => api.get<ProspectOptions>("/admin/prospects/options"),
    saveProspectOptions: (options) => api.put<ProspectOptions>("/admin/prospects/options", options),
    saveProspects: (input) => api.put<{ version: string }>("/admin/prospects", input),
    listWhatsAppTeamChats: () => api.get<WhatsAppTeamChat[]>("/admin/whatsapp-team/chats"),
    getWhatsAppTeamChat: (professionalId) => api.get<WhatsAppTeamConversation>(`/admin/whatsapp-team/chats/${id(professionalId)}`),
    getStalledNotice: () => api.get<StalledNotice>("/admin/stalled-notice"),
    setStalledNotice: (days) => api.put<StalledNotice>("/admin/stalled-notice", { days }),
    setPaymentReminders: (businessId, input) => api.put<Business>(`/admin/businesses/${id(businessId)}/payment-reminders`, input),
    setReferredBy: (businessId, referredBy) =>
      api.put<AdminBusinessReferrals>(`/admin/businesses/${id(businessId)}/referred-by`, { referredBy }),
    listReferralRewards: () => api.get<ReferralReward[]>("/admin/referral-rewards"),
    applyReferralReward: (businessId) => api.post<void>(`/admin/referral-rewards/${id(businessId)}/apply`),
    deleteBusiness: (businessId, input) => api.delete(`/admin/businesses/${id(businessId)}`, input),
    listCategories: () => api.get<AdminBusinessCategory[]>("/admin/categories"),
    createCategory: (input) => api.post<BusinessCategoryInfo>("/admin/categories", input),
    updateCategory: (categoryId, input) => api.put<BusinessCategoryInfo>(`/admin/categories/${id(categoryId)}`, input),
    deleteCategory: (categoryId) => api.delete(`/admin/categories/${id(categoryId)}`),
    listPlanRequests: () => api.get<AdminPlanRequest[]>("/admin/plan-requests"),
    approvePlanRequest: (requestId) => api.post<void>(`/admin/plan-requests/${id(requestId)}/approve`),
    rejectPlanRequest: (requestId, input) => api.post<void>(`/admin/plan-requests/${id(requestId)}/reject`, input),
    listUsers: () => api.get<AdminUserSummary[]>("/admin/users"),
    listActivityDays: () => api.get<ActivityDay[]>("/admin/activity/days"),
    getWhatsAppTeamMonth: () => api.get<WhatsAppTeamMonth>("/admin/whatsapp-team/days"),
    listAccountDays: () => api.get<AccountDay[]>("/admin/users/days"),
    getUser: (userId) => api.get<AdminUserDetail>(`/admin/users/${id(userId)}`),
    setUserActive: (userId, isActive) => api.patch<User>(`/admin/users/${id(userId)}/active`, { isActive }),
    setUserPassword: (userId, input) => api.put<void>(`/admin/users/${id(userId)}/password`, input),
    listPlatformAdmins: () => api.get<PlatformAdmin[]>("/admin/platform-admins"),
    addPlatformAdmin: (input) => api.post<PlatformAdmin>("/admin/platform-admins", input),
    addBusinessMember: (businessId, input) =>
      api.post<TeamMember>(`/admin/businesses/${id(businessId)}/members`, input),
    assignBusinessOwner: (businessId, input) =>
      api.post<TeamMember>(`/admin/businesses/${id(businessId)}/owner`, input),
    listAuditLogs: (filters) => api.get<AuditLogPage<AdminAuditLog>>("/admin/audit-logs", { ...filters }),
    listEmails: (filter: AdminEmailFilter = "all") =>
      api.get<EmailNotification[]>(filter === "all" ? "/admin/emails" : `/admin/emails?filter=${filter}`),
    updateSettings: (input) => api.put<PlatformSettings>("/admin/settings", input),
    updatePanelColors: (input) => api.put<{ colors: BrandColors | null }>("/admin/panel-colors", input),
    setBusinessBilling: (businessId, input) => api.put<AdminBusinessBilling>(`/admin/businesses/${id(businessId)}/billing`, input),
    getPlanPrices: () => api.get<PlanPrices>("/admin/plan-prices"),
    setPlanPrices: (input) => api.put<PlanPrices>("/admin/plan-prices", input),
    listBillingCharges: (month) => api.get<AdminBillingList>("/admin/billing", { month }),
    approveBillingCharge: (chargeId) => api.post<void>(`/admin/billing/charges/${id(chargeId)}/approve`),
    rejectBillingCharge: (chargeId, input) => api.post<void>(`/admin/billing/charges/${id(chargeId)}/reject`, input),
    markBillingChargePaid: (chargeId, input) => api.post<void>(`/admin/billing/charges/${id(chargeId)}/mark-paid`, input),
    voidBillingCharge: (chargeId, input) => api.post<void>(`/admin/billing/charges/${id(chargeId)}/void`, input),
    getBillingReceiptUrl: (chargeId) => api.get<{ url: string }>(`/admin/billing/charges/${id(chargeId)}/receipt`),
    getBillingAccounts: () => api.get<{ bankAccounts: BankAccount[] }>("/admin/billing-accounts"),
    setBillingAccounts: (input) => api.put<{ bankAccounts: BankAccount[] }>("/admin/billing-accounts", input),
  },

  push: {
    // Un front publicado antes que la API (sin /api/push): como si no hubiera avisos, no se ve nada.
    getConfig: () =>
      api.get<PushConfig>("/push/config").catch((error: unknown) => {
        if (error instanceof DataError && error.code === "not_found") return { available: false, publicKey: null, kinds: [] };
        throw error;
      }),
    saveDevice: (input) => api.put<PushDevice>("/push/device", input),
    updateKinds: (endpoint, mutedKinds) => api.patch<Pick<PushDevice, "mutedKinds">>("/push/device", { endpoint, mutedKinds }),
    turnOff: (endpoint) => api.post<void>("/push/device/off", { endpoint }),
    sendTest: (endpoint) => api.post<{ sent: true }>("/push/device/test", { endpoint }),
  },

  notices: {
    business: (businessId) => noticesAt(`/businesses/${id(businessId)}/notices`),
    platform: noticesAt("/admin/notices"),
  },

  whatsapp: {
    setClientConsent: (businessId, clientId, enabled) =>
      api.put<Client>(`${business(businessId)}/clients/${id(clientId)}/whatsapp-reminders`, { enabled }),
    summary: (businessId) => api.get<WhatsAppSummary>(`${business(businessId)}/whatsapp`),
    listMessages: (businessId) => api.get<WhatsAppMessage[]>(`${business(businessId)}/whatsapp/messages`),
  },

  telegram: {
    status: (businessId, professionalId) => api.get<TelegramStatus>(`${agenda(businessId, professionalId)}/telegram`),
    createCode: (businessId, professionalId) => api.post<TelegramLinkCode>(`${agenda(businessId, professionalId)}/telegram/code`),
    disconnect: (businessId, professionalId) => api.post<void>(`${agenda(businessId, professionalId)}/telegram/disconnect`),
    resetCalendarFeed: (businessId, professionalId) =>
      api.post<CalendarFeed>(`${agenda(businessId, professionalId)}/calendar-feed/reset`),
    publicCalendar: (token) => api.get<PublicCalendarFeed>(`/public/calendar/${id(token)}`),
  },
};

/** Las cuatro rutas de una campana (la del negocio o la de /admin). */
function noticesAt(base: string): NoticeRepository {
  return {
    unread: () => api.get<{ unread: number }>(`${base}/unread`),
    list: (filters = {}) =>
      api.get<PanelNoticePage>(base, { limit: filters.limit, unread: filters.unread ? 1 : undefined, cursor: filters.cursor }),
    markRead: (noticeId) => api.post<void>(`${base}/${id(noticeId)}/read`),
    markAllRead: () => api.post<void>(`${base}/read-all`),
  };
}
