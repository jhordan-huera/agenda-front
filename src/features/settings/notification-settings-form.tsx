import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useBusinessId } from "@/features/auth/use-session";
import { useUpdateBusiness } from "@/hooks/queries/use-account";
import { queryKeys } from "@/hooks/queries/query-keys";
import { DEFAULT_NOTIFICATION_SETTINGS } from "@/lib/constants/business";
import { getErrorMessage } from "@/lib/data";
import type { Business, NotificationSettings } from "@/types";
import { SettingsSection } from "./settings-section";
import { SwitchField } from "./switch-field";
import { useSettingsForm } from "./use-settings-form";
import { WhatsAppReminderNote } from "./whatsapp-reminder-note";

const REMINDER_OPTIONS = [2, 12, 24, 48];

/** Con los valores por defecto: los negocios de antes no traen los ajustes nuevos. */
const settingsOf = (business: Business): Required<NotificationSettings> => ({
  ...DEFAULT_NOTIFICATION_SETTINGS,
  ...business.notificationSettings,
  surveys: business.notificationSettings.surveys ?? false,
  controlReminders: business.notificationSettings.controlReminders ?? false,
});

/** Guardados de las dos secciones en fila: cada uno parte de lo que dejó el anterior. */
let saveQueue: Promise<unknown> = Promise.resolve();

/**
 * Guarda los campos de una sección. La API sustituye todos los ajustes de avisos de una vez: se
 * envían los recién leídos con los de esta sección encima, para no deshacer lo que guardó la otra
 * (guardar "Emails a tus clientes" deshacía "Avisos por WhatsApp").
 */
function useSaveNotificationSettings(business: Business) {
  const businessId = useBusinessId();
  const queryClient = useQueryClient();
  const updateBusiness = useUpdateBusiness();
  const [saving, setSaving] = useState(false);

  const save = async (fields: Partial<NotificationSettings>) => {
    setSaving(true);
    const run = saveQueue.then(() => {
      const latest = queryClient.getQueryData<Business>(queryKeys.business(businessId)) ?? business;
      return updateBusiness.mutateAsync({ notificationSettings: { ...settingsOf(latest), ...fields } });
    });
    saveQueue = run.catch(() => undefined);
    try {
      await run;
    } finally {
      setSaving(false);
    }
  };
  return { save, saving };
}

export function NotificationSettingsForm({ business }: { business: Business }) {
  const current = settingsOf(business);
  // Sólo los campos de esta sección: los de WhatsApp los guarda la suya.
  const { values, setField, dirty, reset } = useSettingsForm({
    confirmations: current.confirmations,
    reminders: current.reminders,
    cancellations: current.cancellations,
    reminderHoursBefore: current.reminderHoursBefore,
    followUps: current.followUps,
  });
  const { save, saving } = useSaveNotificationSettings(business);

  const submit = async () => {
    try {
      await save(values);
      reset(values);
      toast.success("Preferencias de notificación guardadas");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <SettingsSection
      title="Emails a tus clientes"
      description="Elige qué emails automáticos reciben tus clientes. Los emails de cuenta (registro, contraseña) se envían siempre."
      dirty={dirty}
      saving={saving}
      onSubmit={submit}
      onDiscard={() => reset()}
    >
      <SwitchField
        label="Confirmaciones"
        description="Al reservar, confirmar o modificar una cita, y si vuelve a quedar pendiente de confirmar."
        checked={values.confirmations}
        onCheckedChange={(checked) => setField("confirmations", checked)}
      />
      <SwitchField
        label="Recordatorios"
        description="Un recordatorio antes de cada cita pendiente o confirmada."
        checked={values.reminders}
        onCheckedChange={(checked) => setField("reminders", checked)}
      >
        {values.reminders && (
          <label className="flex flex-wrap items-center gap-3 text-sm">
            Enviar
            <Select
              value={String(values.reminderHoursBefore)}
              onValueChange={(hours) => setField("reminderHoursBefore", Number(hours))}
            >
              <SelectTrigger aria-label="Antelación del recordatorio" className="w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                {REMINDER_OPTIONS.map((hours) => (
                  <SelectItem key={hours} value={String(hours)}>
                    {hours} horas
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            antes de la cita
          </label>
        )}
        {values.reminders && <WhatsAppReminderNote business={business} />}
      </SwitchField>
      <SwitchField
        label="Cancelaciones"
        description="Cuando una cita se cancela."
        checked={values.cancellations}
        onCheckedChange={(checked) => setField("cancellations", checked)}
      />
      <SwitchField
        label="Seguimiento: Completada y No asistió"
        description="Un gracias por la visita, o una invitación a elegir otra hora con tu enlace de reservas. Sólo de citas de los últimos 7 días."
        checked={values.followUps}
        onCheckedChange={(checked) => setField("followUps", checked)}
      />
    </SettingsSection>
  );
}

/**
 * Avisos por WhatsApp al cambiar una cita: se abre WhatsApp con el mensaje ya escrito y el
 * profesional lo envía (enlace wa.me, sin coste). Comparten el guardado con los emails.
 */
export function WhatsAppNoticeSettingsForm({ business }: { business: Business }) {
  const current = settingsOf(business);
  const { values, setField, dirty, reset } = useSettingsForm({
    whatsappOnStatusChange: current.whatsappOnStatusChange,
    whatsappFollowUps: current.whatsappFollowUps,
  });
  const { save, saving } = useSaveNotificationSettings(business);

  const submit = async () => {
    try {
      await save(values);
      reset(values);
      toast.success("Preferencias de WhatsApp guardadas");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <SettingsSection
      title="Avisos por WhatsApp"
      description="Al cambiar una cita, se abre WhatsApp con el mensaje para tu cliente ya escrito: tú sólo lo revisas y tocas Enviar. Sin costo."
      dirty={dirty}
      saving={saving}
      onSubmit={submit}
      onDiscard={() => reset()}
    >
      <SwitchField
        label="Al confirmar, cancelar o cambiar una cita"
        description="Avisa de la confirmación, la cancelación o la nueva fecha y hora (además del email)."
        checked={values.whatsappOnStatusChange}
        onCheckedChange={(checked) => setField("whatsappOnStatusChange", checked)}
      />
      <SwitchField
        label="Al marcar Completada o No asistió"
        description="Un gracias por la visita, o una invitación a reagendar con tu enlace de reservas."
        checked={values.whatsappFollowUps}
        onCheckedChange={(checked) => setField("whatsappFollowUps", checked)}
      />
    </SettingsSection>
  );
}

/**
 * El informe mensual (spec 040): el día 1, el resumen del mes anterior por email al propietario. Sólo lo ve
 * y lo cambia él: la API ignora el campo si lo manda otra persona del equipo o el modo soporte.
 */
export function MonthlyReportSettingsForm({ business }: { business: Business }) {
  const current = settingsOf(business);
  const { values, setField, dirty, reset } = useSettingsForm({ monthlyReport: current.monthlyReport });
  const { save, saving } = useSaveNotificationSettings(business);

  const submit = async () => {
    try {
      await save(values);
      reset(values);
      toast.success("Preferencia del informe mensual guardada");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <SettingsSection
      title="Tu informe mensual"
      description="Un resumen de lo que pasó en tu negocio cada mes, con tus cifras reales. Sólo lo recibes tú."
      dirty={dirty}
      saving={saving}
      onSubmit={submit}
      onDiscard={() => reset()}
    >
      <SwitchField
        label="Informe mensual por email"
        description="El día 1 de cada mes: tus citas, reservas online, recordatorios y confirmaciones del mes anterior."
        checked={values.monthlyReport}
        onCheckedChange={(checked) => setField("monthlyReport", checked)}
      />
    </SettingsSection>
  );
}

/**
 * La encuesta después de la cita (spec 048): al día siguiente de una cita Atendida, el paciente recibe «¿Cómo te
 * fue?» con 5 estrellas. Apagada al principio; la cambia el propietario. Las respuestas salen en Reportes.
 */
export function SurveySettingsForm({ business }: { business: Business }) {
  const current = settingsOf(business);
  const { values, setField, dirty, reset } = useSettingsForm({ surveys: current.surveys });
  const { save, saving } = useSaveNotificationSettings(business);

  const submit = async () => {
    try {
      await save(values);
      reset(values);
      toast.success(values.surveys ? "Encuesta encendida" : "Encuesta apagada");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <SettingsSection
      title="Encuesta después de la cita"
      description="Para saber cómo les fue a tus pacientes y llamar a quien tuvo una mala experiencia. Las opiniones son privadas: sólo las ve tu equipo, en Reportes."
      dirty={dirty}
      saving={saving}
      onSubmit={submit}
      onDiscard={() => reset()}
    >
      <SwitchField
        label="Preguntar al paciente cómo le fue"
        description="Al día siguiente de su cita atendida, un email con 5 estrellas y un comentario opcional. A cada paciente se le pregunta como mucho una vez cada 3 meses, y puede pedir no recibirlas."
        checked={values.surveys}
        onCheckedChange={(checked) => setField("surveys", checked)}
      />
    </SettingsSection>
  );
}

/**
 * Recordatorio de control (spec 051): el email del día que le toca volver al paciente. La hoja «Controles» de la Agenda
 * funciona aunque esté apagado; «Volver en» se elige en cada servicio.
 */
export function ControlReminderSettingsForm({ business }: { business: Business }) {
  const current = settingsOf(business);
  const { values, setField, dirty, reset } = useSettingsForm({ controlReminders: current.controlReminders });
  const { save, saving } = useSaveNotificationSettings(business);

  const submit = async () => {
    try {
      await save(values);
      reset(values);
      toast.success(values.controlReminders ? "Recordatorio de control encendido" : "Recordatorio de control apagado");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <SettingsSection
      title="Recordatorio de control"
      description="Para que tus pacientes vuelvan cuando les toca. Elige en cada servicio cuándo le toca volver («Volver en»): a quién le toca lo ves siempre en Agenda → Controles."
      dirty={dirty}
      saving={saving}
      onSubmit={submit}
      onDiscard={() => reset()}
    >
      <SwitchField
        label="Recordar a los pacientes cuando les toca volver"
        description="El día que le toca, un email con el botón para reservar. Sólo a quien no tiene una cita por delante, una vez por control, y puede pedir no recibirlos. Al encenderlo no se les escribe a quienes ya les tocaba."
        checked={values.controlReminders}
        onCheckedChange={(checked) => setField("controlReminders", checked)}
      />
    </SettingsSection>
  );
}
