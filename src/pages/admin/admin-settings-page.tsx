import { BellRing, KeyRound, Settings2, ShieldCheck, SunMoon } from "@/components/icons";
import type { ReactNode } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { ErrorState } from "@/components/shared/error-state";
import { FormField } from "@/components/shared/form-field";
import { PageHeader } from "@/components/shared/page-header";
import { PageTitle } from "@/components/shared/page-title";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BillingAccountsCard } from "@/features/admin/billing-accounts-card";
import { PanelColorsCard } from "@/features/admin/panel-colors-card";
import { PlatformTeamCard } from "@/features/admin/platform-team-card";
import { SECTIONS, sectionOf, type Section } from "@/features/admin/settings/platform-status";
import { StalledNoticeCard } from "@/features/admin/settings/stalled-notice-card";
import { StatusPanel } from "@/features/admin/settings/status-panel";
import { WhatsAppStatusCard } from "@/features/admin/whatsapp-status-card";
import { WhatsAppTeamCard } from "@/features/admin/whatsapp-team-card";
import { PushSettingsCard } from "@/features/push/push-settings-card";
import { ChangePasswordForm } from "@/features/settings/change-password-form";
import { SettingsSection, SettingsSectionSkeleton } from "@/features/settings/settings-section";
import { SwitchField } from "@/features/settings/switch-field";
import { ThemeModeCard } from "@/features/settings/theme-mode-card";
import { TwoFactorSettings } from "@/features/settings/two-factor-settings";
import { useSettingsForm } from "@/features/settings/use-settings-form";
import { usePlatformSettings, useUpdatePlatformSettings } from "@/hooks/queries/use-admin";
import { getErrorMessage } from "@/lib/data";
import { platformSettingsSchema } from "@/lib/validations/admin";
import { cn } from "@/lib/utils";
import { validate } from "@/lib/validations/validate";
import type { PlatformSettings } from "@/types";

/**
 * /admin → Configuración (spec 081): por partes, con el estado de la plataforma en la primera. Todas quedan montadas: al pasar a otra no se
 * pierde lo que se estaba escribiendo.
 */
export default function AdminSettingsPage() {
  const settings = usePlatformSettings();
  const [params, setParams] = useSearchParams();
  const section = sectionOf(params.get("seccion"));
  const open = (next: Section) => setParams(next === "general" ? {} : { seccion: next }, { replace: true });
  const part = (value: Section, children: ReactNode) => (
    <div key={value} hidden={section !== value} className={cn("grid min-w-0 gap-3 sm:gap-4", section !== value && "hidden")}>
      {children}
    </div>
  );

  return (
    <div className="@container space-y-3 sm:space-y-4">
      <PageTitle title="Configuración de la plataforma" />
      <PageHeader title="Configuración" description="Los ajustes de la plataforma y de tu cuenta." />

      <div className="grid grid-cols-1 items-start gap-3 sm:gap-4 @[46rem]:grid-cols-[13.5rem_minmax(0,1fr)]">
        <nav aria-label="Partes de la configuración" className="panel-rise rounded-xl bg-card p-2 ring-1 ring-foreground/10 @max-[46rem]:hidden">
          <ul className="grid gap-0.5">
            {SECTIONS.map(({ value, label }) => (
              <li key={value}>
                <button
                  type="button"
                  aria-current={section === value ? "page" : undefined}
                  onClick={() => open(value)}
                  className={cn(
                    "w-full cursor-pointer rounded-lg px-3 py-2 text-left text-sm text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
                    section === value && "bg-accent font-semibold text-ink hover:bg-accent hover:text-ink",
                  )}
                >
                  {label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <Select value={section} onValueChange={(value) => open(sectionOf(value))}>
          <SelectTrigger aria-label="Parte de la configuración" className="w-full bg-background @[46rem]:hidden">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper">
            {SECTIONS.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="@container min-w-0">
          {part(
            "general",
            <>
              <StatusPanel onSection={open} />
              {settings.isPending ? (
                <SettingsSectionSkeleton fields={3} />
              ) : settings.isError ? (
                <ErrorState onRetry={() => settings.refetch()} />
              ) : (
                <PlatformSettingsForm settings={settings.data} />
              )}
            </>,
          )}
          {/* Las cuentas de las mensualidades (spec 029): aparte de la configuración pública. */}
          {part("cobros", <BillingAccountsCard />)}
          {/* El chip de los avisos al equipo (spec 071) y el número de los recordatorios (spec 060). */}
          {part(
            "whatsapp",
            <>
              <WhatsAppTeamCard />
              <WhatsAppStatusCard />
            </>,
          )}
          {part("equipo", <PlatformTeamCard />)}
          {part(
            "apariencia",
            <>
              <PanelColorsCard />
              <ThemeModeCard icon={SunMoon} />
            </>,
          )}
          {part(
            "avisos",
            <>
              <PushSettingsCard audience="platform" icon={BellRing} />
              <StalledNoticeCard />
            </>,
          )}
          {part(
            "cuenta",
            <>
              <TwoFactorSettings icon={ShieldCheck} />
              <ChangePasswordForm icon={KeyRound} />
            </>,
          )}
        </div>
      </div>
    </div>
  );
}

function PlatformSettingsForm({ settings }: { settings: PlatformSettings }) {
  const update = useUpdatePlatformSettings();
  const { values, setField, errors, setErrors, dirty, reset } = useSettingsForm(settings);

  const submit = async () => {
    const result = validate(platformSettingsSchema, values);
    setErrors(result.errors);
    if (!result.success) return;
    try {
      reset(await update.mutateAsync(result.data));
      toast.success("Configuración guardada");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <SettingsSection
      title="Altas de negocios y soporte"
      icon={Settings2}
      description="Decide quién puede crear negocios en la plataforma y cómo te contactan."
      dirty={dirty}
      saving={update.isPending}
      onSubmit={submit}
      onDiscard={() => reset()}
    >
      <SwitchField
        label="Registro público abierto"
        description={
          values.allowPublicSignup
            ? "Cualquier profesional puede crear su cuenta en /register y configurar su negocio. Tú también puedes crearlos desde Negocios."
            : "El registro está cerrado: sólo tú creas negocios y propietarios desde Negocios → Nuevo negocio."
        }
        checked={values.allowPublicSignup}
        onCheckedChange={(checked) => setField("allowPublicSignup", checked)}
      />
      <FormField
        label="Email de soporte"
        error={errors.supportEmail}
        hint="Se muestra a negocios suspendidos, cuentas desactivadas y en el registro cerrado."
      >
        {(field) => (
          <Input {...field} type="email" value={values.supportEmail} onChange={(e) => setField("supportEmail", e.target.value)} />
        )}
      </FormField>
      <FormField
        label="Teléfono de soporte (WhatsApp)"
        optional
        error={errors.supportPhone}
        hint="Se muestra junto al email con un enlace para escribirte por WhatsApp."
      >
        {(field) => (
          <Input
            {...field}
            type="tel"
            inputMode="tel"
            placeholder="099 000 0000"
            value={values.supportPhone}
            onChange={(e) => setField("supportPhone", e.target.value)}
          />
        )}
      </FormField>
    </SettingsSection>
  );
}
