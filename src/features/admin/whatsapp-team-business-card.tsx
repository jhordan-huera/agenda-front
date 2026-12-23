import { toast } from "sonner";
import { SettingsSection } from "@/features/settings/settings-section";
import { SwitchField } from "@/features/settings/switch-field";
import { useSettingsForm } from "@/features/settings/use-settings-form";
import { useSetWhatsAppTeam, useWhatsAppTeamStatus } from "@/hooks/queries/use-admin";
import { getErrorMessage } from "@/lib/data";
import type { Business } from "@/types";

/**
 * Los avisos de la agenda por WhatsApp al equipo en este negocio (spec 071). Sólo el super admin lo cambia; queda en la
 * actividad del negocio. Al apagarlo, lo que estaba en cola ya no sale.
 */
export function WhatsAppTeamBusinessCard({ business }: { business: Business }) {
  const { values, setField, dirty, reset } = useSettingsForm({ enabled: business.whatsappTeam ?? false });
  const save = useSetWhatsAppTeam();
  const status = useWhatsAppTeamStatus();
  const state = status.data?.state;

  const submit = async () => {
    try {
      const saved = await save.mutateAsync({ businessId: business.id, enabled: values.enabled });
      reset({ enabled: saved.whatsappTeam ?? false });
      toast.success(saved.whatsappTeam ? "Avisos por WhatsApp al equipo activados" : "Avisos por WhatsApp al equipo desactivados");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <SettingsSection
      title="Avisos por WhatsApp al equipo"
      description="Desde el chip de Agenda360, a cada profesional del negocio. El negocio no puede cambiarlo desde su configuración."
      dirty={dirty}
      saving={save.isPending}
      onSubmit={submit}
      onDiscard={() => reset()}
    >
      <SwitchField
        label="Enviar los avisos de la agenda por WhatsApp"
        description="Las reservas y los cambios (como por Telegram), la agenda de la mañana, un recordatorio 1 hora antes de cada cita y, al terminar su día, las citas sin marcar con botones para decir si el paciente asistió. Van al celular del usuario de cada agenda o, si no tiene, al teléfono del negocio. Salen en la pasada del cron: hasta 10 minutos después."
        checked={values.enabled}
        onCheckedChange={(checked) => setField("enabled", checked)}
      />
      {state && state !== "linked" && (
        <p className="text-sm text-muted-foreground">
          El chip no está vinculado ahora: vincúlalo en Configuración. Hasta entonces no sale ninguno.
        </p>
      )}
    </SettingsSection>
  );
}
