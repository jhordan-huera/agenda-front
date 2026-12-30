import { useState } from "react";
import { toast } from "sonner";
import { Hourglass } from "@/components/icons";
import { FormField } from "@/components/shared/form-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SettingsSection, SettingsSectionSkeleton } from "@/features/settings/settings-section";
import { useSetStalledNotice, useStalledNotice } from "@/hooks/queries/use-admin";
import { STALLED_DAYS_OPTIONS } from "@/lib/constants/business";
import { getErrorMessage } from "@/lib/data";
import { plural } from "@/lib/format";

const label = (days: number) => (days === 0 ? "No avisarme" : `A los ${plural(days, "día", "días")} sin citas`);

/** «Negocios sin empezar» (spec 082): a los cuántos días sin citas se avisa al super admin. Con una API anterior no sale. */
export function StalledNoticeCard() {
  const notice = useStalledNotice();
  if (notice.isPending) return <SettingsSectionSkeleton fields={1} />;
  return notice.data ? <StalledNoticeForm key={notice.data.days} saved={notice.data.days} /> : null;
}

function StalledNoticeForm({ saved }: { saved: number }) {
  const [days, setDays] = useState(saved);
  const save = useSetStalledNotice();
  const options = [...new Set<number>([...STALLED_DAYS_OPTIONS, saved])].sort((a, b) => a - b);

  const submit = async () => {
    try {
      await save.mutateAsync(days);
      toast.success(days === 0 ? "Ya no te avisaremos" : "Aviso guardado");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <SettingsSection
      title="Negocios sin empezar"
      icon={Hourglass}
      description="Un aviso cuando un negocio nuevo sigue sin ninguna cita, para que le escribas. Llega una sola vez por negocio; Agenda360 no le escribe."
      dirty={days !== saved}
      saving={save.isPending}
      onSubmit={submit}
      onDiscard={() => setDays(saved)}
    >
      <FormField label="Cuándo avisarme">
        {(field) => (
          <Select value={String(days)} onValueChange={(value) => setDays(Number(value))}>
            <SelectTrigger {...field} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              {options.map((option) => (
                <SelectItem key={option} value={String(option)}>
                  {label(option)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </FormField>
    </SettingsSection>
  );
}
