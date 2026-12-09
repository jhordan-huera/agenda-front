import { toast } from "sonner";
import { SettingsSection } from "@/features/settings/settings-section";
import { SwitchField } from "@/features/settings/switch-field";
import { useSettingsForm } from "@/features/settings/use-settings-form";
import { useSetWhatsAppReminders, useWhatsAppStatus } from "@/hooks/queries/use-admin";
import { getErrorMessage } from "@/lib/data";
import type { Business } from "@/types";

/**
 * Los recordatorios por WhatsApp en este negocio (spec 060). Sólo el super admin lo cambia; queda en la actividad del
 * negocio. Al apagarlo no sale ninguno más, aunque haya pacientes que aceptaron (su marca se conserva).
 */
export function WhatsAppRemindersCard({ business }: { business: Business }) {
  const { values, setField, dirty, reset } = useSettingsForm({ enabled: business.whatsappReminders ?? false });
  const save = useSetWhatsAppReminders();
  const status = useWhatsAppStatus();
  const state = status.data?.state;

  const submit = async () => {
    try {
      const saved = await save.mutateAsync({ businessId: business.id, enabled: values.enabled });
      reset({ enabled: saved.whatsappReminders ?? false });
      toast.success(saved.whatsappReminders ? "Recordatorios por WhatsApp activados" : "Recordatorios por WhatsApp desactivados");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <SettingsSection
      title="Recordatorios por WhatsApp"
      description="Desde el número de Agenda360, sólo a los pacientes que lo acepten. El negocio no puede cambiarlo desde su configuración."
      dirty={dirty}
      saving={save.isPending}
      onSubmit={submit}
      onDiscard={() => reset()}
    >
      <SwitchField
        label="Enviar recordatorios por WhatsApp"
        description="Con la misma antelación que el email, que sigue saliendo igual. Los pacientes lo aceptan al reservar online o se marca en su ficha cuando lo piden. Si lo apagas, no sale ninguno más."
        checked={values.enabled}
        onCheckedChange={(checked) => setField("enabled", checked)}
      />
      {state && state !== "connected" && (
        <p className="text-sm text-muted-foreground">
          {state === "unconfigured"
            ? "El número todavía no está configurado: la reserva no ofrecerá la casilla hasta que lo esté."
            : "El número está desconectado ahora: los recordatorios salen sólo por email hasta que vuelva."}
        </p>
      )}
    </SettingsSection>
  );
}
