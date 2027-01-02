import type {
  AdminBusinessInput,
  AdminMemberInput,
  BillingPaidInput,
  BillingReasonInput,
  BusinessBillingInput,
  BusinessOwnerInput,
  BusinessCategoryInput,
  BusinessDeletionInput,
  PanelColorsInput,
  PaymentRemindersInput,
  PlanPricesInput,
  PlanRejectionInput,
  PlatformAdminInput,
  PlatformBankAccountsInput,
  PlatformSettingsInput,
  UserPasswordInput,
} from "@/lib/validations/admin";
import type {
  AppointmentCorrectionInput,
  AppointmentInput,
  AppointmentSeriesInput,
  AppointmentSeriesPreviewInput,
  CloseAllInput,
  PatientCancelInput,
  TeamCancelInput,
} from "@/lib/validations/appointment";
import type {
  ClinicalAddendumInput,
  ClinicalAttachmentInput,
  ClinicalNoteDateInput,
  ClinicalNoteInput,
  ClinicalProfileInput,
  ClinicalTemplateInput,
} from "@/lib/validations/clinical";
import type { PublicBookingInput } from "@/lib/validations/booking";
import type { SurveyAnswerInput } from "@/lib/validations/survey";
import type { PublicWaitlistInput, WaitlistEntryInput } from "@/lib/validations/waitlist";
import type {
  BookingSettingsInput,
  BusinessProfileInput,
  NotificationSettingsInput,
  OnboardingInput,
  ProfileInput,
} from "@/lib/validations/business";
import type { ClientInput, ConfirmClaimInput } from "@/lib/validations/client";
import type { ClientImportInput } from "@/lib/validations/client-import";
import type { ImageUploadInput } from "@/lib/validations/images";
import type { ReceiptInput } from "@/lib/validations/payment";
import type { ProfessionalInput } from "@/lib/validations/professional";
import type { BlockedTimeInput, ScheduleDayInput } from "@/lib/validations/schedule";
import type { ServiceInput } from "@/lib/validations/service";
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
  AdminCalendarFilters,
  AdminGrowthDetail,
  AdminPending,
  AdminPlanRequest,
  AdminUserDetail,
  AccountDay,
  ActivityDay,
  AdminUserSummary,
  AnalyticsMonth,
  AnalyticsMonths,
  AnalyticsPeriod,
  AnalyticsSnapshot,
  PatientsAnalytics,
  PatientsPeriod,
  Appointment,
  AppointmentSeriesCreated,
  AppointmentSeriesPreview,
  AppointmentStatus,
  AppointmentsToClose,
  AppointmentsToCloseCount,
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
  AuditEntityType,
  AuditLogPage,
  BankAccount,
  BillingCharge,
  BillingReceiptUpload,
  BlockedTime,
  BookingConfirmation,
  BrandColors,
  Business,
  BusinessBilling,
  BusinessCategoryInfo,
  BusinessReferrals,
  BusinessRole,
  CalendarFeed,
  BusinessStatus,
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
  SocialLinks,
  ClientActivity,
  PendingPaymentsSummary,
  ClientImportResult,
  ClientRequiredFields,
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
  ISODate,
  PlanId,
  PlanPrices,
  PlanUsage,
  PlatformSettings,
  PlatformStats,
  Professional,
  ProfessionalScope,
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
  WhatsAppNoticeKind,
  PlatformAdmin,
  PushConfig,
  PushDevice,
  PushKind,
  PanelNoticePage,
  WhatsAppMessage,
  WhatsAppStatus,
  ProspectOp,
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

/**
 * Contrato de acceso a datos (el "backend" de la aplicación).
 *
 * La implementación (api-repository.ts) llama a la API de agenda-backend, que:
 * - Autorizar: la sesión pertenece al negocio (`businessId`) y su rol tiene permiso.
 * - Validar la entrada con los esquemas Zod (nunca confiar en el formulario).
 * - Aplicar los límites del plan.
 * Las operaciones rechazadas lanzan DataError con códigos: unauthorized, forbidden,
 * validation, conflict, not_found o plan_limit.
 */

export interface UserRepository {
  getById(userId: string): Promise<User | null>;
  /**
   * Sólo el propio usuario puede editar su perfil. Para cambiar el email hace falta `currentPassword`
   * (falla con `validation` si no viene o no es la correcta).
   */
  update(userId: string, input: ProfileInput & { currentPassword?: string }): Promise<User>;
}

export interface CreateBusinessInput extends OnboardingInput {
  schedules: ScheduleDayInput[];
  firstService: ServiceInput;
}

export interface UpdateBusinessInput extends Partial<BusinessProfileInput> {
  bookingSettings?: BookingSettingsInput;
  notificationSettings?: NotificationSettingsInput;
  clinicalRecordsEnabled?: boolean;
  /** null: vuelve a los colores de Agenda360. */
  brandColors?: BrandColors | null;
  /** Qué pacientes ve quien tiene el rol Profesional. */
  professionalScope?: ProfessionalScope;
  /** Las redes del negocio (spec 052), ya como enlaces; sin el campo, no se tocan. */
  socialLinks?: SocialLinks;
}

export interface BusinessRepository {
  getById(businessId: string): Promise<Business | null>;
  /** Onboarding: crea negocio, membresía owner, profesional, suscripción FREE, horario y primer servicio. */
  create(input: CreateBusinessInput): Promise<Business>;
  update(businessId: string, input: UpdateBusinessInput): Promise<Business>;
  isSlugAvailable(slug: string, excludeBusinessId?: string): Promise<boolean>;
  /** El programa de referidos (spec 023): sólo el propietario (`forbidden` a los demás roles). */
  getReferrals(businessId: string): Promise<BusinessReferrals>;
  /** «Primeros pasos» de un negocio nuevo (spec 082): quien gestiona el negocio. */
  getFirstSteps(businessId: string): Promise<FirstSteps>;
  /** Copió o compartió el enlace de reservas; sólo cuenta la primera vez. */
  markLinkShared(businessId: string): Promise<{ ok: true }>;
  /** «Ocultar» la lista, para todo el equipo. */
  closeFirstSteps(businessId: string): Promise<{ ok: true }>;
}

/**
 * Profesionales (agendas). Los ve todo el equipo; los gestionan el propietario y los administradores.
 * Cuántos pueden estar activos lo fija el plan (`plan_limit`).
 */
export interface ProfessionalRepository {
  list(businessId: string): Promise<Professional[]>;
  create(businessId: string, input: ProfessionalInput): Promise<Professional>;
  update(businessId: string, professionalId: string, input: ProfessionalInput): Promise<Professional>;
  /**
   * Sólo el interruptor de las invitaciones de calendario (spec 027): el profesional, en su agenda; quien
   * gestiona los profesionales, en cualquiera. Sin email responde `validation`.
   */
  setCalendarInvites(businessId: string, professionalId: string, calendarInvites: boolean): Promise<Professional>;
  /** Sólo sin citas (`conflict`): con historial, se desactiva. */
  remove(businessId: string, professionalId: string): Promise<void>;
}

export interface TeamRepository {
  list(businessId: string): Promise<TeamMember[]>;
  updateRole(businessId: string, userId: string, role: Exclude<BusinessRole, "owner">): Promise<void>;
  remove(businessId: string, userId: string): Promise<void>;
  /** Autoriza (o retira) el acceso de un miembro a las historias clínicas. */
  setClinicalAccess(businessId: string, userId: string, access: boolean): Promise<void>;
}

export interface SubscriptionRepository {
  get(businessId: string): Promise<Subscription | null>;
  /** Uso frente a los límites (los planes y precios no se muestran al negocio: los gestiona la plataforma). */
  getUsage(businessId: string): Promise<PlanUsage>;
}

/**
 * La mensualidad del propietario (spec 029): sólo el propietario (y el super admin en modo soporte, que sólo
 * la ve); los demás roles reciben `forbidden`. Leerla crea el cobro del mes si ya llegó su día de pago.
 */
export interface BillingRepository {
  get(businessId: string): Promise<BusinessBilling>;
  /** Registra el comprobante de un cobro (por pagar o rechazado) y da la URL firmada para subirlo. */
  requestReceiptUpload(businessId: string, chargeId: string, input: ReceiptInput): Promise<BillingReceiptUpload>;
  /** El archivo ya subió: el cobro pasa a «En revisión» y el super admin recibe un aviso. */
  completeReceiptUpload(businessId: string, chargeId: string, receiptId: string): Promise<BillingCharge>;
  /** El último comprobante del cobro, con una URL firmada de unos minutos. */
  getReceiptUrl(businessId: string, chargeId: string): Promise<{ url: string }>;
}

/**
 * Historia clínica. Exige que el negocio la tenga activada y que el usuario sea el
 * propietario o un miembro autorizado; el super admin en modo soporte sólo gestiona los formatos
 * (spec 025). No hay borrado: las evoluciones sólo admiten aclaraciones.
 */
export interface ClinicalRecordRepository {
  /**
   * Formatos de evolución del negocio: los propios primero, luego los recomendados y el resto.
   * Con `includeInactive`, también los propios desactivados (gestión de formatos).
   */
  listTemplates(businessId: string, includeInactive?: boolean): Promise<ClinicalTemplate[]>;
  getTemplate(businessId: string, templateId: string): Promise<ClinicalTemplate>;
  /** Formatos propios: planes Pro y Business, sólo el propietario. Cada cambio crea una versión. */
  createTemplate(businessId: string, input: ClinicalTemplateInput): Promise<ClinicalTemplate>;
  updateTemplate(businessId: string, templateId: string, input: ClinicalTemplateInput): Promise<ClinicalTemplate>;
  setTemplateActive(businessId: string, templateId: string, active: boolean): Promise<ClinicalTemplate>;
  /** Formato de todo el negocio (sólo el propietario; cualquier plan). */
  setDefaultTemplate(businessId: string, templateId: string): Promise<ClinicalTemplate>;
  /** Archivos: pide la URL de subida, el navegador sube y luego se confirma. */
  requestAttachmentUpload(businessId: string, clientId: string, input: ClinicalAttachmentInput): Promise<ClinicalAttachmentUpload>;
  completeAttachmentUpload(businessId: string, attachmentId: string): Promise<ClinicalAttachment>;
  getAttachmentUrl(businessId: string, attachmentId: string): Promise<{ url: string }>;
  /** Devuelve antecedentes y evoluciones, y deja constancia del acceso en la auditoría. */
  get(businessId: string, clientId: string): Promise<ClinicalRecord>;
  saveProfile(businessId: string, clientId: string, input: ClinicalProfileInput): Promise<ClinicalProfile>;
  addNote(businessId: string, clientId: string, input: ClinicalNoteInput): Promise<ClinicalNote>;
  addAddendum(businessId: string, noteId: string, input: ClinicalAddendumInput): Promise<ClinicalNote>;
  /** Corrige la fecha de la consulta (spec 037): queda en la actividad. */
  changeNoteDate(businessId: string, noteId: string, input: ClinicalNoteDateInput): Promise<ClinicalNote>;
}

/**
 * Descargar los datos del negocio (spec 028): el propietario, todo el negocio; el rol Profesional, lo de su
 * agenda (las historias, sólo con acceso clínico). Los demás, y el super admin en modo soporte, reciben
 * `forbidden`. `summary` empieza la descarga y la deja en la actividad; cada parte se pide con el cursor
 * de la anterior.
 */
export interface DataExportRepository {
  summary(businessId: string): Promise<DataExportSummary>;
  /** De 500 en 500. */
  clients(businessId: string, cursor?: string): Promise<DataExportPage<DataExportClient>>;
  /** De 1000 en 1000. */
  appointments(businessId: string, cursor?: string): Promise<DataExportPage<DataExportAppointment>>;
  /** La lista de espera (spec 047), de 1000 en 1000. */
  waitlist(businessId: string, cursor?: string): Promise<DataExportPage<DataExportWaitlistEntry>>;
  /** Las encuestas respondidas (spec 048), de 1000 en 1000. */
  surveys(businessId: string, cursor?: string): Promise<DataExportPage<DataExportSurvey>>;
  /** De hasta 50 pacientes (`forbidden` si la descarga no lleva lo clínico). */
  clinical(businessId: string, cursor?: string): Promise<DataExportClinicalPage>;
  /** El enlace de unos minutos de un archivo de la historia, sin registrar cada apertura. */
  attachmentUrl(businessId: string, attachmentId: string): Promise<{ url: string }>;
}

export interface ClientRepository {
  list(businessId: string): Promise<Client[]>;
  getById(businessId: string, clientId: string): Promise<Client | null>;
  /** Resumen de las citas de cada cliente, calculado en la API (sin descargar el historial). */
  activity(businessId: string): Promise<ClientActivity[]>;
  create(businessId: string, input: ClientInput): Promise<Client>;
  update(businessId: string, clientId: string, input: ClientInput): Promise<Client>;
  /** Elimina el cliente y su historial de citas. */
  remove(businessId: string, clientId: string): Promise<void>;
  /**
   * «Es el mismo paciente»: une un paciente «Por verificar» a la ficha cuya cédula escribió (spec
   * 009). Devuelve la ficha (con el email o el teléfono nuevos, si se pidió).
   */
  confirmClaim(businessId: string, clientId: string, input: ConfirmClaimInput): Promise<Client>;
  /**
   * Importa pacientes desde las filas de un Excel o un CSV (spec 012), todo o nada: crea los válidos y
   * nuevos y no toca los que ya existían. Sin emails a los pacientes.
   */
  importMany(businessId: string, input: ClientImportInput): Promise<ClientImportResult>;
}

export interface ServiceRepository {
  list(businessId: string): Promise<Service[]>;
  create(businessId: string, input: ServiceInput): Promise<Service>;
  update(businessId: string, serviceId: string, input: ServiceInput): Promise<Service>;
  /** Falla con `conflict` si el servicio tiene citas asociadas. */
  remove(businessId: string, serviceId: string): Promise<void>;
}

export interface AppointmentFilters {
  from?: ISODate;
  to?: ISODate;
  clientId?: string;
}

export interface AppointmentRepository {
  list(businessId: string, filters?: AppointmentFilters): Promise<Appointment[]>;
  getById(businessId: string, appointmentId: string): Promise<Appointment | null>;
  /** Falla con `conflict` si se solapa con otra cita activa y con `plan_limit` si se superó el plan. */
  create(businessId: string, input: AppointmentInput): Promise<Appointment>;
  update(businessId: string, appointmentId: string, input: AppointmentInput): Promise<Appointment>;
  /**
   * `notify: false`: corrige un error sin avisar al paciente (spec 008). `onlyIfOpen` (la lista «Por
   * cerrar», spec 018): falla con `conflict` si otra persona ya la cerró, y su estado se respeta. `cancel`: el
   * motivo, obligatorio para cancelar (spec 058).
   */
  updateStatus(
    businessId: string,
    appointmentId: string,
    status: AppointmentStatus,
    notify?: boolean,
    options?: { onlyIfOpen?: boolean; cancel?: TeamCancelInput },
  ): Promise<Appointment>;
  /**
   * «Corregir estado» de una cita completada (spec 020): sólo el propietario (y el super admin en modo
   * soporte), a Confirmada, No asistió o Cancelada, con un motivo que queda en la actividad. Los demás roles
   * reciben `forbidden`; una cita que no está completada, `conflict`. `notify`, por defecto, no.
   */
  correctStatus(businessId: string, appointmentId: string, input: AppointmentCorrectionInput): Promise<Appointment>;
  /**
   * La lista «Por cerrar» (spec 018): las citas que ya terminaron y siguen Pendiente o Confirmada, de la
   * más vieja a la más nueva, en tandas de 50 (`cursor`: el `nextCursor` de la anterior). El rol
   * Profesional recibe sólo las de su agenda; sin agenda asignada, `forbidden`.
   */
  listToClose(businessId: string, cursor?: string): Promise<AppointmentsToClose>;
  /** Sólo las cifras de la lista (el contador del panel): una consulta barata, sin nombres. */
  countToClose(businessId: string): Promise<AppointmentsToCloseCount>;
  /**
   * «Marcar todas como completadas»: las que se ven en la lista, en una transacción. Las que alguien ya
   * cerró (o no son de su agenda) vuelven en `skipped`, sin tocarlas. Al paciente sólo se le escribe con `notify`.
   */
  closeAll(businessId: string, input: CloseAllInput): Promise<CloseAllResult>;
  /** La lista de fechas de una serie, antes de crearla (spec 011): no cambia nada. */
  previewSeries(businessId: string, input: AppointmentSeriesPreviewInput): Promise<AppointmentSeriesPreview>;
  /**
   * Crea la serie con las fechas que quedaron en la lista. Las que se ocuparon mientras tanto vuelven en
   * `skipped`; si no se puede crear ninguna, falla con `conflict` (o `plan_limit`).
   */
  createSeries(businessId: string, input: AppointmentSeriesInput): Promise<AppointmentSeriesCreated>;
  /**
   * «Cancelar ésta y las siguientes» de una serie: las citas canceladas, en orden. `notify`: «Avisar al
   * paciente»; `cancel`: el motivo, el mismo para todas (spec 058).
   */
  cancelFollowing(
    businessId: string,
    appointmentId: string,
    notify: boolean,
    cancel: TeamCancelInput,
  ): Promise<{ cancelled: Appointment[] }>;
  /** Registra en la actividad que se abrió WhatsApp con el aviso de un cambio de la cita. */
  /** `clientId`: a cuál de los pacientes de la cita (con varios pacientes, un registro por cada uno). */
  logWhatsAppNotice(businessId: string, appointmentId: string, kind: WhatsAppNoticeKind, clientId?: string): Promise<void>;
  /** Llegada del paciente (o quitarla): sólo en citas pendientes o confirmadas. */
  setArrival(businessId: string, appointmentId: string, arrived: boolean): Promise<Appointment>;
  /** Marca la cita como pagada (o lo deshace). */
  setPaid(businessId: string, appointmentId: string, paid: boolean): Promise<Appointment>;
  /** «Por cobrar» (spec 046): el total de Inicio, con el alcance de quien lo pide. */
  pendingPaymentsSummary(businessId: string): Promise<PendingPaymentsSummary>;
  /** «Marcar todas como pagadas»: sólo las pedidas que siguen por cobrar. Devuelve cuántas marcó. */
  payPending(businessId: string, clientId: string, appointmentIds: string[]): Promise<{ paid: number }>;
  /** Comprobantes de pago que envió el paciente, del más antiguo al más reciente. */
  listReceipts(businessId: string, appointmentId: string): Promise<PaymentReceipt[]>;
  /** URL de unos minutos para ver el comprobante. */
  getReceiptUrl(businessId: string, receiptId: string): Promise<{ url: string }>;
}

export interface ScheduleRepository {
  list(businessId: string): Promise<Schedule[]>;
  /** El horario semanal de un profesional; devuelve el suyo. */
  saveWeek(businessId: string, professionalId: string, days: ScheduleDayInput[]): Promise<Schedule[]>;
}

export interface BlockedTimeRepository {
  list(businessId: string): Promise<BlockedTime[]>;
  create(businessId: string, input: BlockedTimeInput): Promise<BlockedTime>;
  remove(businessId: string, blockedTimeId: string): Promise<void>;
}

export interface NotificationRepository {
  /** Emails del negocio y emails de cuenta de sus miembros (bandeja de salida). */
  list(businessId: string): Promise<EmailNotification[]>;
}

export interface AuditLogFilters {
  entityType?: AuditEntityType;
  entityId?: string;
  /** Un usuario, "online" (reservas desde la página pública) o "support" (el super admin). */
  actorId?: string;
  /** Desde y hasta (ISO 8601; `to` no incluido). */
  from?: string;
  to?: string;
  /** Busca en el resumen y en el autor. */
  q?: string;
  /** Id de la última entrada vista ("Cargar más"). */
  cursor?: string;
  /** Por página (máximo 1000). */
  limit?: number;
}

export interface AuditLogRepository {
  /** Actividad del negocio, sin los eventos de sesión (ésos sólo los ve el super admin). */
  list(businessId: string, filters?: AuditLogFilters): Promise<AuditLogPage>;
}

/** Operaciones públicas (sin sesión): página de reservas /book/:slug. */
export interface PublicBookingRepository {
  /**
   * `fresh`: sin la copia guardada (la CDN y el navegador la guardan hasta 90 s). Lo usa «Reservar esta hora» de la
   * lista de espera (spec 047): la hora se acaba de liberar y una copia vieja la mostraría ocupada.
   */
  getProfile(slug: string, fresh?: boolean): Promise<PublicBusinessProfile | null>;
  /**
   * Revalida la disponibilidad, los topes del día y el plan, une la reserva a la ficha de la cédula
   * (si coincide su email, spec 050) o crea el cliente, crea la cita y envía emails.
   * `captchaToken`: token de Turnstile, si el perfil trae `captchaSiteKey` (cada token sirve una vez).
   */
  book(slug: string, input: PublicBookingInput, captchaToken?: string): Promise<BookingConfirmation>;
  /** Site Key del CAPTCHA de las páginas sin negocio (el registro); null: no se pide. */
  getCaptchaSiteKey(): Promise<string | null>;
  /** Enlace de pago de una cita (/pago/:token): datos para transferir y comprobantes enviados. */
  getPayment(token: string): Promise<PublicPayment>;
  /** «Pagaré en la consulta» (spec 082), o volver a la transferencia. */
  setPayAtVisit(token: string, atVisit: boolean): Promise<PublicPayment>;
  requestReceiptUpload(token: string, input: ReceiptInput): Promise<PaymentReceiptUpload>;
  /** Tras subir el archivo: la API comprueba que llegó y avisa al negocio. */
  completeReceiptUpload(token: string, receiptId: string): Promise<PaymentReceipt>;
  /** Página «Tu cita» (/cita/:token, spec 010): la cita de ese enlace y lo que puede hacer quien lo abre. */
  getAppointment(token: string): Promise<PublicAppointment>;
  /** «Confirmo que voy»: una marca aparte, no cambia el estado de la cita. Repetirlo no cambia nada. */
  confirmAppointment(token: string): Promise<PublicAppointmentResult>;
  /**
   * «Cancelar mi cita»: sólo el paciente principal, si el negocio lo permite y aún está en plazo. `input`: el
   * motivo y la nota, los dos opcionales (spec 058).
   */
  cancelAppointment(token: string, input?: PatientCancelInput): Promise<PublicAppointmentResult>;
  /** Lista de espera (spec 047): anotarse desde la página de reservas, con el CAPTCHA. */
  joinWaitlist(slug: string, input: PublicWaitlistInput, captchaToken?: string): Promise<{ until: ISODate }>;
  /** El enlace personal de quien espera: lo que pidió y sus datos. */
  getWaitlistEntry(token: string): Promise<PublicWaitlistEntry>;
  leaveWaitlist(token: string): Promise<{ closed: true }>;
  /** La encuesta después de la cita (spec 048), en /encuesta/:token. */
  getSurvey(token: string): Promise<PublicSurvey>;
  answerSurvey(token: string, input: SurveyAnswerInput): Promise<PublicSurvey>;
  /** «No quiero recibir estas encuestas». Repetirlo no hace nada. */
  surveyOptOut(token: string): Promise<{ optedOut: true }>;
  /** El recordatorio de control (spec 051), en /recordatorio/:token: el negocio y si ya pidió no recibirlos. */
  getControlReminder(token: string): Promise<PublicControlReminder>;
  /** «No quiero recibir estos recordatorios». Repetirlo no hace nada. */
  controlReminderOptOut(token: string): Promise<{ optedOut: true }>;
}

/** Filtros de «Recompensas» (spec 052). `code`: busca una por su código, escrito como sea. */
export interface LoyaltyRewardFilters {
  clientId?: string;
  benefitId?: string;
  status?: string;
  code?: string;
}

/**
 * La tarjeta de fidelización (spec 052), lo del equipo: el programa y los beneficios (propietario y administrador), la
 * ficha, el canje (también Recepción) y «Escanear» (quien maneja citas; el Profesional, en su agenda).
 */
export interface LoyaltyRepository {
  program(businessId: string): Promise<LoyaltyProgram>;
  saveProgram(businessId: string, input: unknown): Promise<LoyaltyProgram>;
  benefits(businessId: string): Promise<LoyaltyBenefit[]>;
  createBenefit(businessId: string, input: unknown): Promise<LoyaltyBenefit>;
  updateBenefit(businessId: string, benefitId: string, input: unknown): Promise<LoyaltyBenefit>;
  /** Lo borra si nadie lo ganó; si no, lo archiva (`archived`). */
  deleteBenefit(businessId: string, benefitId: string): Promise<{ archived: boolean }>;
  members(businessId: string): Promise<LoyaltyMember[]>;
  rewards(businessId: string, filters?: LoyaltyRewardFilters): Promise<LoyaltyReward[]>;
  summary(businessId: string): Promise<LoyaltySummary>;
  /** Canjear, en una cita del paciente (su precio baja si no está pagada) o sin cita. */
  redeem(businessId: string, rewardId: string, appointmentId: string | null): Promise<LoyaltyReward>;
  clientLoyalty(businessId: string, clientId: string): Promise<ClientLoyalty>;
  scan(businessId: string, token: string): Promise<ScanResult>;
  /** Unir la cuenta: con una cita de hoy o, sin cita (`appointmentId` null), a una ficha con su mismo teléfono. */
  link(businessId: string, input: { token: string; appointmentId: string | null; clientId: string }): Promise<ScanResult>;
  /** «Paciente nuevo»: crea su ficha (el teléfono lo pone la API, el de la cuenta) y une la cuenta. */
  newClient(businessId: string, input: { token: string; client: Omit<ClientInput, "phone" | "isActive"> }): Promise<ScanResult>;
  complete(businessId: string, input: { token: string; appointmentId: string }): Promise<ScanResult>;
  /** El enlace de un solo uso para que el paciente cree otra contraseña (con el teléfono para el WhatsApp). */
  resetLink(businessId: string, clientId: string): Promise<PatientResetLink>;
  /** «Desunir la cuenta»: la ficha conserva sus sellos; la cuenta deja de ver esta tarjeta. */
  unlink(businessId: string, clientId: string): Promise<{ unlinked: true }>;
}

/** La cuenta del paciente (spec 052): /api/patient, con su propia cookie, aparte de la sesión del equipo. */
export interface PatientRepository {
  config(): Promise<{ captchaSiteKey: string | null }>;
  /** La invitación del QR del consultorio (su nombre, su logo y el programa) para «Mi tarjeta». */
  invite(slug: string): Promise<PatientInvite>;
  signup(input: { name: string; phone: string; password: string; captchaToken?: string }): Promise<PatientAccount>;
  login(input: { phone: string; password: string; captchaToken?: string }): Promise<PatientAccount>;
  logout(): Promise<void>;
  /** «Cerrar sesión en todos los dispositivos» (revisión de seguridad 2026-11-18). */
  logoutEverywhere(): Promise<void>;
  me(): Promise<PatientAccount>;
  cards(): Promise<PatientCard[]>;
  newQr(): Promise<PatientAccount>;
  changePassword(input: { currentPassword: string; newPassword: string }): Promise<void>;
  /** Pide la contraseña de la cuenta. */
  deleteAccount(password: string): Promise<void>;
  resetInfo(token: string): Promise<{ valid: boolean; firstName: string | null }>;
  resetPassword(token: string, password: string): Promise<PatientAccount>;
}

/**
 * Los controles (spec 051): la hoja «Controles» de la Agenda (los vencidos y los de los próximos 30 días) o, con
 * `clientId`, los de ese paciente. El rol Profesional, sólo los de su agenda.
 */
export interface ControlReminderRepository {
  list(businessId: string, clientId?: string): Promise<ControlReminder[]>;
  /** «Quitar»: ese control sale de la lista y no se le escribe. */
  remove(businessId: string, appointmentId: string): Promise<{ removed: true }>;
}

/** Las opiniones de los pacientes (spec 048): quien ve Reportes; el rol Profesional, sólo las de su agenda. */
export interface SurveyRepository {
  summary(businessId: string, filters: { from?: string; to?: string; professionalId?: string; clientId?: string }): Promise<SurveySummary>;
}

/** La lista de espera del panel (spec 047): el rol Profesional, sólo la de su agenda. */
export interface WaitlistRepository {
  list(businessId: string): Promise<WaitlistEntry[]>;
  /** «Anotar»: un paciente que ya existe o datos nuevos (si ya esperaba con ese email, se actualiza). */
  add(businessId: string, input: WaitlistEntryInput): Promise<WaitlistEntry>;
  /** «Quitar» o, al guardar su cita, «Agendar». */
  close(businessId: string, entryId: string, reason: "removed" | "scheduled"): Promise<{ closed: true }>;
}

/** Logos y fotos: URL firmada para subir la imagen al almacenamiento y su dirección pública. */
export interface ImageRepository {
  requestUpload(input: ImageUploadInput): Promise<ImageUpload>;
}

/** Configuración pública de la plataforma (p. ej. si el registro está abierto). Sin sesión. */
export interface PlatformRepository {
  getSettings(): Promise<PlatformSettings>;
  /** Categorías de negocio (todas, con `isActive`). */
  listCategories(): Promise<BusinessCategoryInfo[]>;
  /** El negocio de un código de referidos (spec 023), sólo si está activo; null si no. */
  getReferrer(code: string): Promise<{ name: string } | null>;
}

/** El negocio recién creado, aún sin propietario (se agrega con assignBusinessOwner). */
export interface AdminCreateBusinessResult {
  business: Business;
}

/** "admin": acciones del super admin · "security": sesiones (con IP y navegador) · "all": todo. */
export type AdminAuditScope = "admin" | "all" | "security";

export interface AdminAuditFilters extends AuditLogFilters {
  scope: AdminAuditScope;
  businessId?: string;
  /** Una acción concreta, p. ej. "session.login_failed". */
  action?: string;
}

/**
 * Panel del super admin (operador de la plataforma). La API exige
 * `platformRole = super_admin` en todas las operaciones.
 */
export interface PlatformAdminRepository {
  getStats(): Promise<PlatformStats>;
  /** Los números del menú de /admin (spec 067): lo que espera una respuesta en Cobros, Planes y Resumen. */
  getPending(): Promise<AdminPending>;
  /**
   * El detalle de las tarjetas de «Crecimiento del mes» (spec 042): las mismas cifras por negocio. Sólo cifras:
   * ni pacientes ni citas sueltas. Se pide al abrir un panel del Resumen.
   */
  getGrowthDetail(): Promise<AdminGrowthDetail>;
  /**
   * La analítica (spec 016): la última foto de 30 o 90 días, o la de un mes (spec 057), que prepara el cron cada
   * mañana (la API no calcula nada). null: todavía no hay ninguna.
   */
  getAnalytics(period: AnalyticsPeriod): Promise<AnalyticsSnapshot | null>;
  /** «Mes a mes» (spec 057): los meses con foto (el selector) y lo justo de los últimos 12 para las gráficas. */
  getAnalyticsMonths(): Promise<AnalyticsMonths>;
  /** «Pacientes e ingresos» (spec 084): sólo cuentas por negocio. null: todavía no se prepararon. */
  getAnalyticsPatients(period: PatientsPeriod): Promise<PatientsAnalytics | null>;
  /**
   * El calendario de la plataforma (spec 035): sólo cifras por día y por hora, de `from` a `to` (incluido,
   * 42 días como mucho). Nunca pacientes ni citas sueltas.
   */
  getCalendar(from: ISODate, to: ISODate, filters: AdminCalendarFilters): Promise<AdminCalendar>;
  /** Los negocios con citas ese día o, con `hour`, a esa hora: sus cifras por estado y por agenda. */
  getCalendarDay(date: ISODate, hour: number | null, filters: AdminCalendarFilters): Promise<AdminCalendarDay>;
  /**
   * La pantalla «Base de datos» (spec 024): qué ocupa la base, qué la hace trabajar, su mantenimiento y
   * cómo crece. Sólo el super admin principal (los demás reciben `forbidden`); se calcula al pedirla.
   */
  getDatabaseStats(): Promise<DatabaseStats>;
  listBusinesses(): Promise<AdminBusinessSummary[]>;
  getBusiness(businessId: string): Promise<AdminBusinessDetail | null>;
  /** Crea el negocio, todavía sin propietario (se agrega después con assignBusinessOwner). */
  createBusiness(input: AdminBusinessInput): Promise<AdminCreateBusinessResult>;
  /** Suspender bloquea el panel y la página pública del negocio; reactivar lo devuelve a la normalidad. */
  setBusinessStatus(businessId: string, status: BusinessStatus): Promise<Business>;
  changeBusinessPlan(businessId: string, plan: PlanId): Promise<Subscription>;
  /** Agendas contratadas por un negocio Business (null: sin tope). */
  setMaxProfessionals(businessId: string, maxProfessionals: number | null): Promise<Subscription>;
  /**
   * Datos del paciente obligatorios al crearlo o editarlo desde el panel del negocio (el nombre lo es
   * siempre). Sólo el super admin: el negocio no lo cambia, ni desde su configuración.
   */
  setClientRequiredFields(businessId: string, fields: ClientRequiredFields): Promise<Business>;
  /**
   * Citas con varios pacientes (sesiones de pareja, hasta 3 por cita) en el negocio. Sólo el super admin:
   * el negocio no lo cambia.
   */
  setMultiClientAppointments(businessId: string, enabled: boolean): Promise<Business>;
  /** La tarjeta de fidelización en un negocio (spec 052): sólo el super admin; al quitarla se apaga el programa. */
  setLoyaltyAllowed(businessId: string, enabled: boolean): Promise<Business>;
  /** Los recordatorios por WhatsApp en un negocio (spec 060): sólo el super admin; queda en la actividad del negocio. */
  setWhatsAppReminders(businessId: string, enabled: boolean): Promise<Business>;
  /** El número de los recordatorios por WhatsApp (spec 060): su estado, los envíos de hoy y los negocios habilitados. */
  getWhatsAppStatus(): Promise<WhatsAppStatus>;
  /** Los avisos por WhatsApp al equipo en un negocio (spec 071): sólo el super admin; queda en la actividad del negocio. */
  setWhatsAppTeam(businessId: string, enabled: boolean): Promise<Business>;
  /** El chip del WhatsApp del equipo (spec 071): su estado, el código mientras se vincula y los envíos de hoy. */
  getWhatsAppTeamStatus(): Promise<WhatsAppTeamStatus>;
  /** Pide vincular el chip: lo hace la pasada siguiente del cron, que deja el código en el estado. */
  linkWhatsAppTeam(phone: string): Promise<WhatsAppTeamStatus>;
  /** Desvincula el chip (o cancela un pedido que no empezó). */
  unlinkWhatsAppTeam(): Promise<WhatsAppTeamStatus>;
  /** Los prospectos: la hoja de Google si está conectada (spec 076) o el Excel (spec 075); null si todavía no hay. */
  getProspects(): Promise<ProspectsSheet | ProspectsFile | null>;
  /** Cambios en la hoja de Google; devuelve cómo quedó. */
  changeProspectsSheet(ops: ProspectOp[]): Promise<ProspectsSheet>;
  /** El código para pegar en la hoja, con la clave de una conexión nueva; con `update`, el de la hoja ya conectada (spec 078). */
  getProspectsSheetCode(update?: boolean): Promise<{ code: string }>;
  /** Pone en la hoja la lista de estados de ahora, con sus colores. Falla si tiene pegado el código anterior. */
  updateProspectsSheetStatuses(): Promise<ProspectsSheet>;
  /** Los teléfonos que pidieron BAJA: no salen en la lista del día (spec 079). */
  listProspectOptOuts(): Promise<string[]>;
  /** Los estados, las anotaciones, las prioridades y los mensajes de los prospectos (spec 078). */
  getProspectOptions(): Promise<ProspectOptions>;
  saveProspectOptions(options: ProspectOptions): Promise<ProspectOptions>;
  /** Conecta la hoja por el enlace de su código y le suma `ops` (los que ya están se saltan). */
  connectProspectsSheet(input: { url: string; ops: ProspectOp[] }): Promise<ProspectsSheet>;
  disconnectProspectsSheet(): Promise<void>;
  /** Guarda el Excel si nadie guardó otro después de `base`. */
  saveProspects(input: { base: string | null; content: string }): Promise<{ version: string }>;
  /** Los mensajes del WhatsApp del equipo como un chat (spec 074): cada profesional con su último mensaje. */
  listWhatsAppTeamChats(): Promise<WhatsAppTeamChat[]>;
  getWhatsAppTeamChat(professionalId: string): Promise<WhatsAppTeamConversation>;
  /**
   * «Pedir el comprobante de pago» (spec 039). Sólo el super admin: el interruptor y, con él encendido, los
   * días de los recordatorios (siempre antes de la cita).
   */
  /** Los negocios sin empezar y a los cuántos días se avisa (spec 082). */
  getStalledNotice(): Promise<StalledNotice>;
  setStalledNotice(days: number): Promise<StalledNotice>;
  setPaymentReminders(businessId: string, input: PaymentRemindersInput): Promise<Business>;
  /** «Recomendado por» (spec 023): otro negocio o null. Queda en la actividad. */
  setReferredBy(businessId: string, referredBy: string | null): Promise<AdminBusinessReferrals>;
  /** «Descuentos por referidos» (spec 023): los ganados y pendientes de aplicar. */
  listReferralRewards(): Promise<ReferralReward[]>;
  /** «Marcar como aplicado» (`conflict` si no se ganó o ya se aplicó). Queda en la actividad. */
  applyReferralReward(businessId: string): Promise<void>;
  /** Para siempre: sus datos, sus archivos y las cuentas de su equipo. Hay que escribir su nombre. */
  deleteBusiness(businessId: string, input: BusinessDeletionInput): Promise<void>;
  listCategories(): Promise<AdminBusinessCategory[]>;
  createCategory(input: BusinessCategoryInput): Promise<BusinessCategoryInfo>;
  updateCategory(categoryId: string, input: BusinessCategoryInput): Promise<BusinessCategoryInfo>;
  /** Falla con `conflict` si algún negocio la usa (hay que desactivarla). */
  deleteCategory(categoryId: string): Promise<void>;
  /** Pendientes primero y resueltas en los últimos 30 días. */
  listPlanRequests(): Promise<AdminPlanRequest[]>;
  /** Aplica el plan solicitado y avisa al propietario por email. */
  approvePlanRequest(requestId: string): Promise<void>;
  rejectPlanRequest(requestId: string, input: PlanRejectionInput): Promise<void>;
  listUsers(): Promise<AdminUserSummary[]>;
  /** Las acciones y los intentos fallidos de cada uno de los últimos 14 días (spec 081). */
  listActivityDays(): Promise<ActivityDay[]>;
  /** Los mensajes del WhatsApp del equipo este mes, por día (spec 081). */
  getWhatsAppTeamMonth(): Promise<WhatsAppTeamMonth>;
  /** Cuántas cuentas entraron cada día, en los últimos 30 (spec 081). */
  listAccountDays(): Promise<AccountDay[]>;
  /** La ficha de una cuenta (spec 072): sus negocios, cómo entra y sus últimas acciones. */
  getUser(userId: string): Promise<AdminUserDetail>;
  setUserActive(userId: string, isActive: boolean): Promise<User>;
  /** Pone la contraseña que elige el super admin, se la envía por email y cierra sus sesiones. */
  setUserPassword(userId: string, input: UserPasswordInput): Promise<void>;
  /** Equipo de la plataforma: los super admins. */
  listPlatformAdmins(): Promise<PlatformAdmin[]>;
  /** Sólo el super admin principal: otro super admin para el soporte (le llega un email con sus datos). */
  addPlatformAdmin(input: PlatformAdminInput): Promise<PlatformAdmin>;
  /** Crea un miembro del equipo de un negocio con la contraseña que elige el super admin. */
  addBusinessMember(businessId: string, input: AdminMemberInput): Promise<TeamMember>;
  /**
   * Propietario de un negocio que aún no lo tiene (cuenta nueva o una existente sin negocio); le
   * llega un email con su acceso. Con una sola agenda sin usuario, esa pasa a ser la suya.
   */
  assignBusinessOwner(businessId: string, input: BusinessOwnerInput): Promise<TeamMember>;
  listAuditLogs(filters: AdminAuditFilters): Promise<AuditLogPage<AdminAuditLog>>;
  /** Los emails de la plataforma (bandeja de salida global): los de «Emails de hoy», los fallidos o todos. */
  listEmails(filter?: AdminEmailFilter): Promise<EmailNotification[]>;
  updateSettings(input: PlatformSettingsInput): Promise<PlatformSettings>;
  /** Colores del panel de plataforma de la cuenta que lo pide (spec 007). */
  updatePanelColors(input: PanelColorsInput): Promise<{ colors: BrandColors | null }>;
  /**
   * La mensualidad de un negocio (spec 029): el precio especial (null: el de su plan), el día de pago y el
   * primer cobro. Queda en la actividad.
   */
  setBusinessBilling(businessId: string, input: BusinessBillingInput): Promise<AdminBusinessBilling>;
  /** Los precios de los planes (/admin → Planes, spec 029): nunca van en la configuración pública. */
  getPlanPrices(): Promise<PlanPrices>;
  /** Valen desde el siguiente cobro de cada negocio. Queda en la actividad. */
  setPlanPrices(input: PlanPricesInput): Promise<PlanPrices>;
  /** /admin → Cobros (specs 029 y 068): los cobros de la vista de un mes, con cuántos hay y cuánto suman en cada estado. */
  listBillingCharges(month: AnalyticsMonth): Promise<AdminBillingList>;
  /** «Pagado»: el comprobante está bien (`conflict` si el cobro no está en revisión). */
  approveBillingCharge(chargeId: string): Promise<void>;
  /** «Rechazar», con el motivo: le llega al propietario y se le vuelve a abrir la pantalla de pago. */
  rejectBillingCharge(chargeId: string, input: BillingReasonInput): Promise<void>;
  /** «Pagado sin comprobante»: el pago llegó por otra vía (efectivo…). */
  markBillingChargePaid(chargeId: string, input: BillingPaidInput): Promise<void>;
  /** «Anular», con el motivo: ya no se cobra (sus descuentos de referidos vuelven a quedar libres). */
  voidBillingCharge(chargeId: string, input: BillingReasonInput): Promise<void>;
  /** El último comprobante de un cobro, con una URL firmada de unos minutos. */
  getBillingReceiptUrl(chargeId: string): Promise<{ url: string }>;
  /** Las cuentas de Agenda360 para recibir las mensualidades (nunca van en la configuración pública). */
  getBillingAccounts(): Promise<{ bankAccounts: BankAccount[] }>;
  setBillingAccounts(input: PlatformBankAccountsInput): Promise<{ bankAccounts: BankAccount[] }>;
}

/** El aparato (este navegador) en el servicio de avisos: lo que da `PushSubscription.toJSON()`. */
export interface PushDeviceInput {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  /** La dirección anterior, si el servicio de avisos la renovó (conserva los tipos). */
  previousEndpoint?: string;
}

/**
 * Avisos en el celular (spec 013): sólo el propietario de un negocio y el super admin. El aparato se
 * identifica por su dirección, siempre en el cuerpo de la petición.
 */
export interface PushRepository {
  /** La clave pública y los tipos del rol. Si la API todavía no tiene avisos (404), `available: false`. */
  getConfig(): Promise<PushConfig>;
  /** Activa o actualiza este aparato (y quita la pausa de «Cerrar sesión»). */
  saveDevice(input: PushDeviceInput): Promise<PushDevice>;
  /** Los tipos apagados en este aparato. */
  updateKinds(endpoint: string, mutedKinds: PushKind[]): Promise<Pick<PushDevice, "mutedKinds">>;
  /** «Desactivar en este celular». Sin error si ya no existía. */
  turnOff(endpoint: string): Promise<void>;
  /** El aviso de prueba, al momento. Falla con `conflict` si el aparato ya no existe y `push_failed` si no salió. */
  sendTest(endpoint: string): Promise<{ sent: true }>;
}

/** Qué avisos pedir (GET …/notices). */
export interface NoticeListFilters {
  /** De 1 a 50; 20 por defecto (la lista de la campana). */
  limit?: number;
  /** Sólo los no leídos. */
  unread?: boolean;
  /** El `nextCursor` de la página anterior («Cargar más»). */
  cursor?: string;
}

/**
 * La campana de una persona (spec 014): la del negocio (`/businesses/:id/notices`, cualquier rol del
 * equipo; el super admin en modo soporte recibe `forbidden`) o la de /admin (`/admin/notices`). Cada
 * persona recibe lo suyo y lleva su propio leído. Leer no va a la actividad.
 */
export interface NoticeRepository {
  /** El contador: una consulta barata, sin textos. */
  unread(): Promise<{ unread: number }>;
  list(filters?: NoticeListFilters): Promise<PanelNoticePage>;
  /** Al tocarlo. Repetirlo no cambia nada; `not_found` si no existe o no es de esta persona. */
  markRead(noticeId: string): Promise<void>;
  /** «Marcar todo como leído». */
  markAllRead(): Promise<void>;
}

/** Los recordatorios por WhatsApp de un negocio (spec 060). */
export interface WhatsAppRepository {
  /**
   * La marca de la ficha, cuando el paciente lo pide (o ya no quiere). Queda en la actividad; `conflict` si el
   * negocio no está habilitado y se quiere marcar (quitarla siempre se puede).
   */
  setClientConsent(businessId: string, clientId: string, enabled: boolean): Promise<Client>;
  /** Sólo el propietario: si está habilitado, el estado del número y cuántos pacientes aceptaron. */
  summary(businessId: string): Promise<WhatsAppSummary>;
  /** Sólo el propietario: los últimos 100 mensajes, sin los teléfonos. */
  listMessages(businessId: string): Promise<WhatsAppMessage[]>;
}

/**
 * Los avisos por Telegram de una ficha y su agenda en el calendario del celular (spec 062). En el panel, sólo el propio
 * profesional o quien tenga `professionals.manage`; vincular, desconectar y cambiar el enlace quedan en la actividad.
 */
export interface TelegramRepository {
  /** El estado de la ficha; la primera vez crea el enlace del calendario. */
  status(businessId: string, professionalId: string): Promise<TelegramStatus>;
  /** Un código nuevo para vincular (un solo uso, 15 minutos). */
  createCode(businessId: string, professionalId: string): Promise<TelegramLinkCode>;
  /** «Desconectar»: sólo de este negocio; el bot se lo confirma al profesional. */
  disconnect(businessId: string, professionalId: string): Promise<void>;
  /** «Cambiar el enlace»: el anterior deja de funcionar. */
  resetCalendarFeed(businessId: string, professionalId: string): Promise<CalendarFeed>;
  /** La página /calendario/:token, sin sesión; `not_found` si el enlace ya no existe. */
  publicCalendar(token: string): Promise<PublicCalendarFeed>;
}

/** El centro de avisos del panel (spec 014): la campana del negocio y la de /admin. */
export interface NoticesRepository {
  business(businessId: string): NoticeRepository;
  platform: NoticeRepository;
}

export interface DataRepository {
  users: UserRepository;
  businesses: BusinessRepository;
  professionals: ProfessionalRepository;
  team: TeamRepository;
  subscriptions: SubscriptionRepository;
  billing: BillingRepository;
  clients: ClientRepository;
  clinicalRecords: ClinicalRecordRepository;
  dataExport: DataExportRepository;
  services: ServiceRepository;
  appointments: AppointmentRepository;
  schedules: ScheduleRepository;
  blockedTimes: BlockedTimeRepository;
  notifications: NotificationRepository;
  auditLogs: AuditLogRepository;
  publicBooking: PublicBookingRepository;
  waitlist: WaitlistRepository;
  surveys: SurveyRepository;
  controlReminders: ControlReminderRepository;
  loyalty: LoyaltyRepository;
  patient: PatientRepository;
  images: ImageRepository;
  platform: PlatformRepository;
  admin: PlatformAdminRepository;
  push: PushRepository;
  notices: NoticesRepository;
  whatsapp: WhatsAppRepository;
  telegram: TelegramRepository;
}
