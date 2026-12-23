import { CircleAlert } from "@/components/icons";
import { useNavigate } from "react-router";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { PasswordInput } from "@/components/shared/password-input";
import { SubmitButton } from "@/components/shared/submit-button";
import { Input } from "@/components/ui/input";
import { CAPTCHA_BOX_CLASS, useCaptcha } from "@/features/booking/use-captcha";
import { useCaptchaSiteKey } from "@/hooks/queries/use-public-booking";
import { getErrorMessage } from "@/lib/data/errors";
import { validate, type FieldErrors } from "@/lib/validations/validate";
import { loadAuthSchemas } from "./auth-schemas";
import { FORM_ALERT } from "./auth-styles";
import { useSession } from "./use-session";

const INITIAL_VALUES = { firstName: "", lastName: "", email: "", phone: "", password: "", confirmPassword: "" };

export function RegisterForm() {
  const navigate = useNavigate();
  const { signUp } = useSession();
  const [values, setValues] = useState(INITIAL_VALUES);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // CAPTCHA (casi siempre invisible): el registro envía un email de bienvenida a la dirección escrita.
  const siteKey = useCaptchaSiteKey();
  const { containerRef: captchaRef, getToken: getCaptchaToken } = useCaptcha(siteKey.data ?? null);

  useEffect(() => {
    loadAuthSchemas().catch(() => undefined);
  }, []);

  const update = (key: keyof typeof INITIAL_VALUES) => (event: ChangeEvent<HTMLInputElement>) =>
    setValues({ ...values, [key]: event.target.value });

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    let schemas;
    try {
      schemas = await loadAuthSchemas();
    } catch (error) {
      setFormError(getErrorMessage(error));
      return;
    }
    const result = validate(schemas.registerSchema, values);
    setErrors(result.errors);
    setFormError(null);
    if (!result.success) return;

    setPending(true);
    try {
      // El token va junto a los datos: la API lo comprueba antes de crear la cuenta.
      const input = { ...result.data, captchaToken: await getCaptchaToken() };
      await signUp(input);
      toast.success("Cuenta creada. Configuremos tu negocio.");
      navigate("/onboarding", { replace: true });
    } catch (error) {
      setFormError(getErrorMessage(error));
      setPending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-5">
      {formError && (
        <p role="alert" className={FORM_ALERT}>
          <CircleAlert aria-hidden />
          {formError}
        </p>
      )}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <FormField label="Nombre" error={errors.firstName}>
          {(field) => (
            <Input {...field} autoComplete="given-name" className="h-11" value={values.firstName} onChange={update("firstName")} />
          )}
        </FormField>
        <FormField label="Apellido" error={errors.lastName}>
          {(field) => (
            <Input {...field} autoComplete="family-name" className="h-11" value={values.lastName} onChange={update("lastName")} />
          )}
        </FormField>
      </div>
      <FormField label="Email" error={errors.email}>
        {(field) => (
          <Input
            {...field}
            type="email"
            autoComplete="email"
            placeholder="tu@email.com"
            className="h-11"
            value={values.email}
            onChange={update("email")}
          />
        )}
      </FormField>
      <FormField label="Teléfono" error={errors.phone}>
        {(field) => (
          <Input
            {...field}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="099 123 4567"
            className="h-11"
            value={values.phone}
            onChange={update("phone")}
          />
        )}
      </FormField>
      <FormField label="Contraseña" error={errors.password} hint="Mínimo 8 caracteres.">
        {(field) => (
          <PasswordInput {...field} className="h-11" autoComplete="new-password" value={values.password} onChange={update("password")} />
        )}
      </FormField>
      <FormField label="Confirmar contraseña" error={errors.confirmPassword}>
        {(field) => (
          <PasswordInput
            {...field}
            className="h-11"
            autoComplete="new-password"
            value={values.confirmPassword}
            onChange={update("confirmPassword")}
          />
        )}
      </FormField>
      <div>
        {/* Sólo ocupa espacio si Cloudflare pide marcar la casilla. */}
        <div ref={captchaRef} className={CAPTCHA_BOX_CLASS} />
        <SubmitButton size="lg" className="h-11 w-full text-base" loading={pending} disabled={siteKey.isPending} loadingText="Creando cuenta…">
          Crear cuenta
        </SubmitButton>
      </div>
      {/* Sin términos del servicio hasta que existan (spec 015). En otra pestaña: el formulario no se pierde. */}
      <p className="text-center text-xs text-muted-foreground">
        Al crear tu cuenta aceptas la{" "}
        <a
          href="/privacidad"
          target="_blank"
          rel="noreferrer"
          className="relative rounded-sm underline decoration-rule-strong underline-offset-4 outline-none before:absolute before:-inset-x-1 before:-inset-y-3.5 before:content-[''] hover:text-foreground hover:decoration-current focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          política de privacidad
        </a>
        .
      </p>
    </form>
  );
}
