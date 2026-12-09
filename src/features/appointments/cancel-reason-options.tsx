import { Textarea } from "@/components/ui/textarea";
import { CANCEL_NOTE_MAX } from "@/lib/constants/appointment-status";
import { cn } from "@/lib/utils";

interface CancelReasonOptionsProps<Reason extends string> {
  /** El `name` de los radios (único en la pantalla). */
  name: string;
  /** El id del texto que nombra el grupo («¿Por qué se cancela?»). */
  labelledBy: string;
  reasons: readonly Reason[];
  labels: Record<Reason, string>;
  value: Reason | null;
  onChange: (reason: Reason) => void;
  /** El id del mensaje de error, si se muestra. */
  errorId?: string;
  disabled?: boolean;
}

/**
 * Los motivos de la cancelación (spec 058): una fila por motivo, a todo el ancho y de al menos 44 px, con el
 * radio nativo (se elige con el teclado como cualquier grupo de radios). Sirve para la lista del equipo y para
 * la del paciente.
 */
export function CancelReasonOptions<Reason extends string>({
  name,
  labelledBy,
  reasons,
  labels,
  value,
  onChange,
  errorId,
  disabled,
}: CancelReasonOptionsProps<Reason>) {
  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      aria-describedby={errorId}
      aria-invalid={errorId ? true : undefined}
      className="grid gap-1.5"
    >
      {reasons.map((reason) => {
        const checked = value === reason;
        return (
          <label
            key={reason}
            className={cn(
              "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border bg-card px-3 py-2 text-sm transition-[border-color,box-shadow] duration-150 hover:border-rule-strong",
              "has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/50",
              checked && "border-ink/50 ring-1 ring-ink/30",
              disabled && "cursor-not-allowed opacity-60",
            )}
          >
            <input
              type="radio"
              name={name}
              value={reason}
              checked={checked}
              disabled={disabled}
              onChange={() => onChange(reason)}
              className="size-4 shrink-0 accent-primary focus-visible:outline-none"
            />
            <span className="min-w-0 break-words">{labels[reason]}</span>
          </label>
        );
      })}
    </div>
  );
}

interface CancelNoteFieldProps {
  id: string;
  value: string;
  onChange: (note: string) => void;
  /** Debajo del campo, p. ej. «Lo verá el consultorio». */
  hint?: string;
  disabled?: boolean;
}

/**
 * La nota opcional de la cancelación, de hasta 300 caracteres. El campo tiene su alto fijo y el contador está
 * siempre a la vista, para que nada salte al escribir (RF-016).
 */
export function CancelNoteField({ id, value, onChange, hint, disabled }: CancelNoteFieldProps) {
  const hintId = `${id}-hint`;
  return (
    <div className="grid gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium">
          Nota (opcional)
        </label>
        <span className="text-xs text-muted-foreground tabular-nums" aria-hidden>
          {value.length}/{CANCEL_NOTE_MAX}
        </span>
      </div>
      <Textarea
        id={id}
        value={value}
        maxLength={CANCEL_NOTE_MAX}
        rows={3}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        aria-describedby={hint ? hintId : undefined}
        className="min-h-20 resize-none field-sizing-fixed"
      />
      {hint && (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}
