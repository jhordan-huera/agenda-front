import { CircleAlert, LogOut, Phone } from "@/components/icons";
import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { useSignOut } from "@/components/layout/use-sign-out";
import { FormField } from "@/components/shared/form-field";
import { Logo } from "@/components/shared/logo";
import { PageTitle } from "@/components/shared/page-title";
import { SubmitButton } from "@/components/shared/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authService } from "@/lib/auth";
import { getErrorMessage } from "@/lib/data";
import { requiredPhoneField } from "@/lib/validations/fields";
import { validate } from "@/lib/validations/validate";
import { FORM_ALERT } from "./auth-styles";
import { useSession } from "./use-session";

type Field = "phone" | "businessPhone";

/**
 * «Agrega tu teléfono» (spec 073): lo ve quien entra sin teléfono en su cuenta (o el propietario con el negocio sin
 * teléfono), en lugar del panel, de /admin o del onboarding. Pide sólo los que faltan; al guardarlos, la sesión se
 * vuelve a leer y aparece el panel.
 */
export function RequiredPhoneScreen() {
  const { session, refresh } = useSession();
  const queryClient = useQueryClient();
  const signOut = useSignOut();
  const askPhone = Boolean(session?.phoneRequired);
  const askBusiness = Boolean(session?.businessPhoneRequired);
  const [values, setValues] = useState<Record<Field, string>>({ phone: "", businessPhone: "" });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const setField = (field: Field, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const schema = z.object({
      phone: askPhone ? requiredPhoneField : z.string(),
      businessPhone: askBusiness ? requiredPhoneField : z.string(),
    });
    const result = validate(schema, values);
    setErrors(result.errors);
    setFormError(null);
    if (!result.success) return;
    setSaving(true);
    try {
      await authService.completePhones({
        ...(askPhone && { phone: result.data.phone }),
        ...(askBusiness && { businessPhone: result.data.businessPhone }),
      });
      toast.success(askPhone && askBusiness ? "Listo, guardamos los dos teléfonos." : "Listo, guardamos el teléfono.");
      // El perfil y los datos del negocio ya en pantalla traen el teléfono nuevo.
      void queryClient.invalidateQueries();
      await refresh();
    } catch (error) {
      setFormError(getErrorMessage(error));
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-muted/40 px-4 py-10">
      <PageTitle title="Agrega tu teléfono" />
      <Logo />
      <form onSubmit={submit} noValidate className="grid w-full max-w-md gap-5 rounded-2xl border bg-background p-6 shadow-sm sm:p-8">
        <div className="text-center">
          <span aria-hidden className="mx-auto flex size-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <Phone className="size-6" />
          </span>
          <h1 className="mt-4 text-xl font-semibold tracking-tight">{askPhone ? "Agrega tu teléfono" : "Agrega el teléfono del negocio"}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {askPhone && askBusiness
              ? "Tu cuenta y tu negocio necesitan un teléfono para seguir. Así podemos avisarte y ayudarte si lo necesitas."
              : askPhone
                ? "Tu cuenta necesita un teléfono para seguir. Así podemos avisarte y ayudarte si lo necesitas."
                : "Tu negocio necesita un teléfono para seguir. Es el que ven tus pacientes para contactarte."}
          </p>
        </div>
        {formError && (
          <div role="alert" className={FORM_ALERT}>
            <CircleAlert aria-hidden />
            <p>{formError}</p>
          </div>
        )}
        {askPhone && (
          <FormField label="Tu teléfono" error={errors.phone} hint="Por ejemplo 099 123 4567.">
            {(field) => (
              <Input
                {...field}
                autoFocus
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                className="h-11"
                value={values.phone}
                onChange={(event) => setField("phone", event.target.value)}
              />
            )}
          </FormField>
        )}
        {askBusiness && (
          <FormField label="Teléfono del negocio" error={errors.businessPhone} hint="Puede ser el mismo que el tuyo.">
            {(field) => (
              <Input
                {...field}
                autoFocus={!askPhone}
                type="tel"
                inputMode="tel"
                className="h-11"
                value={values.businessPhone}
                onChange={(event) => setField("businessPhone", event.target.value)}
              />
            )}
          </FormField>
        )}
        <SubmitButton size="lg" className="h-11 w-full text-base" loading={saving} loadingText="Guardando…">
          Guardar y continuar
        </SubmitButton>
        <Button type="button" variant="ghost" className="w-full text-muted-foreground" onClick={signOut}>
          <LogOut /> Cerrar sesión
        </Button>
      </form>
    </div>
  );
}
