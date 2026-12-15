import { AlertTriangle } from "@/components/icons";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getAppointmentClientNames } from "@/features/appointments/appointment-utils";
import { ALL_AGENDAS, ProfessionalSelect } from "@/features/professionals/professional-select";
import { useAgendas } from "@/features/professionals/use-agendas";
import { useCurrentBusiness } from "@/hooks/queries/use-account";
import { useAppointments } from "@/hooks/queries/use-appointments";
import { useLookups } from "@/hooks/queries/use-lookups";
import { useCreateBlockedTime } from "@/hooks/queries/use-schedule";
import { useBusinessNow } from "@/hooks/use-business-now";
import { findAppointmentsInsideBlock, type BlockedRange } from "@/lib/availability";
import { getErrorMessage } from "@/lib/data";
import { capitalize, formatDate, formatTimeRange } from "@/lib/format";
import { dateField, timeField } from "@/lib/validations/fields";
import { blockedTimeSchema, type BlockedTimeInput } from "@/lib/validations/schedule";
import { validate, type FieldErrors } from "@/lib/validations/validate";
import type { ISODate } from "@/types";

/** Cuántas citas de las que quedan dentro se nombran; el resto, «y N más». */
const MAX_LISTED = 5;

/** Lo que cubre el bloqueo, en cuanto las fechas (y las horas) están completas: el motivo no hace falta. */
function coveredRange(values: BlockedTimeInput): BlockedRange | null {
  const dates =
    dateField.safeParse(values.startDate).success &&
    dateField.safeParse(values.endDate).success &&
    values.startDate <= values.endDate;
  const hours =
    values.allDay ||
    (timeField.safeParse(values.startTime).success &&
      timeField.safeParse(values.endTime).success &&
      values.startTime < values.endTime);
  return dates && hours ? values : null;
}

interface BlockedTimeFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultDate?: ISODate;
  /** Agenda propuesta (con varias, se puede cambiar o elegir todo el negocio). */
  defaultProfessionalId?: string | null;
}

export function BlockedTimeFormDialog({ open, onOpenChange, defaultDate, defaultProfessionalId }: BlockedTimeFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Bloquear horario</DialogTitle>
          <DialogDescription>
            El tiempo bloqueado no aparecerá como disponible en tu página de reservas.
          </DialogDescription>
        </DialogHeader>
        <BlockedTimeForm
          defaultDate={defaultDate}
          defaultProfessionalId={defaultProfessionalId}
          onDone={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function BlockedTimeForm({
  defaultDate,
  defaultProfessionalId,
  onDone,
}: {
  defaultDate?: ISODate;
  defaultProfessionalId?: string | null;
  onDone: () => void;
}) {
  const { data: business } = useCurrentBusiness();
  const today = useBusinessNow(business?.timezone).date;
  const createBlockedTime = useCreateBlockedTime();
  const agendas = useAgendas();
  // Una sola agenda: el bloqueo es de todo el negocio. El rol Profesional sólo bloquea la suya.
  const fixedProfessionalId = agendas.scoped ? agendas.ownProfessionalId : agendas.multiple ? undefined : null;
  const [values, setValues] = useState<BlockedTimeInput>({
    professionalId: fixedProfessionalId !== undefined ? fixedProfessionalId : (defaultProfessionalId ?? null),
    reason: "",
    allDay: true,
    startDate: defaultDate ?? today,
    endDate: defaultDate ?? today,
    startTime: "14:00",
    endTime: "16:00",
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [checking, setChecking] = useState(false);
  const { clientsById } = useLookups();

  // Las citas pendientes o confirmadas que quedarían dentro (2026-12-15: se bloqueaban días con citas sin
  // ningún aviso). El bloqueo no las cancela: se avisa y el botón pasa a «Bloquear igualmente».
  const range = coveredRange(values);
  const appointmentsQuery = useAppointments(
    { from: range?.startDate ?? today, to: range?.endDate ?? today },
    { keepPrevious: true },
  );
  const inside = range ? findAppointmentsInsideBlock(range, appointmentsQuery.data ?? []) : [];
  // Con un bloqueo de todo el negocio y varias agendas, de quién es cada cita.
  const showProfessional = agendas.multiple && range?.professionalId === null;

  const set = <K extends keyof BlockedTimeInput>(key: K, value: BlockedTimeInput[K]) =>
    setValues((current) => ({ ...current, [key]: value }));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const result = validate(blockedTimeSchema, values);
    setErrors(result.errors);
    if (!result.success) return;

    // Con las citas al día (una reserva online pudo entrar mientras tanto): si aparece una que no estaba en la
    // lista, primero se muestra.
    setChecking(true);
    const fresh = await appointmentsQuery.refetch().finally(() => setChecking(false));
    if (fresh.error) {
      toast.error(getErrorMessage(fresh.error));
      return;
    }
    const shown = new Set(inside.map((appointment) => appointment.id));
    if (findAppointmentsInsideBlock(result.data, fresh.data ?? []).some((appointment) => !shown.has(appointment.id))) {
      toast.warning("Hay citas en esas fechas: revisa la lista antes de bloquear.");
      return;
    }

    try {
      await createBlockedTime.mutateAsync(result.data);
      toast.success("Horario bloqueado");
      onDone();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-4">
      {fixedProfessionalId === undefined && (
        <FormField label="Aplica a" error={errors.professionalId}>
          {(control) => (
            <ProfessionalSelect
              id={control.id}
              professionals={agendas.selectable}
              value={values.professionalId ?? ALL_AGENDAS}
              onValueChange={(value) => set("professionalId", value === ALL_AGENDAS ? null : value)}
              allLabel="Todo el negocio (feriado, cierre)"
            />
          )}
        </FormField>
      )}
      <FormField label="Motivo" error={errors.reason}>
        {(field) => (
          <Input
            {...field}
            autoFocus
            placeholder="Ej.: Vacaciones, trámite personal…"
            value={values.reason}
            onChange={(e) => set("reason", e.target.value)}
          />
        )}
      </FormField>

      <Tabs value={values.allDay ? "days" : "hours"} onValueChange={(tab) => set("allDay", tab === "days")}>
        <TabsList className="w-full">
          <TabsTrigger value="days">Días completos</TabsTrigger>
          <TabsTrigger value="hours">Rango de horas</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="Desde" error={errors.startDate}>
          {(field) => (
            <Input
              {...field}
              type="date"
              value={values.startDate}
              onChange={(e) => {
                const startDate = e.target.value;
                setValues((current) => ({
                  ...current,
                  startDate,
                  endDate: current.endDate < startDate ? startDate : current.endDate,
                }));
              }}
            />
          )}
        </FormField>
        <FormField label="Hasta" error={errors.endDate}>
          {(field) => (
            <Input
              {...field}
              type="date"
              min={values.startDate}
              value={values.endDate}
              onChange={(e) => set("endDate", e.target.value)}
            />
          )}
        </FormField>
      </div>

      {!values.allDay && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Hora inicial" error={errors.startTime}>
            {(field) => (
              <Input
                {...field}
                type="time"
                step={900}
                value={values.startTime}
                onChange={(e) => set("startTime", e.target.value)}
              />
            )}
          </FormField>
          <FormField label="Hora final" error={errors.endTime}>
            {(field) => (
              <Input
                {...field}
                type="time"
                step={900}
                value={values.endTime}
                onChange={(e) => set("endTime", e.target.value)}
              />
            )}
          </FormField>
        </div>
      )}
      {!values.allDay && values.startDate !== values.endDate && (
        <p className="text-xs text-muted-foreground">La franja horaria se bloqueará en cada día del rango.</p>
      )}

      {inside.length > 0 && (
        <div role="status" className="space-y-1.5 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
          <p className="flex gap-2 font-medium">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            {inside.length === 1
              ? "Ya hay 1 cita en esas fechas. El bloqueo no la cancela: muévela o cancélala desde la agenda."
              : `Ya hay ${inside.length} citas en esas fechas. El bloqueo no las cancela: muévelas o cancélalas desde la agenda.`}
          </p>
          <ul className="space-y-0.5 pl-6 tabular-nums">
            {inside.slice(0, MAX_LISTED).map((appointment) => (
              <li key={appointment.id}>
                {capitalize(formatDate(appointment.date, "EEE d MMM"))}, {formatTimeRange(appointment.startTime, appointment.endTime)} ·{" "}
                {getAppointmentClientNames(clientsById, appointment, { fallback: "Cliente" })}
                {showProfessional && ` · ${agendas.byId(appointment.professionalId)?.displayName ?? ""}`}
              </li>
            ))}
            {inside.length > MAX_LISTED && <li>y {inside.length - MAX_LISTED} más</li>}
          </ul>
        </div>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <SubmitButton loading={checking || createBlockedTime.isPending}>{inside.length > 0 ? "Bloquear igualmente" : "Bloquear"}</SubmitButton>
      </DialogFooter>
    </form>
  );
}
