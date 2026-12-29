import { ExternalLink } from "@/components/icons";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { DEFAULT_TIMEZONE } from "@/lib/constants/app";
import { getWhatsAppUrl } from "@/lib/whatsapp";
import type { contactDraft, Prospect } from "./prospects";

interface MessageComposerProps {
  prospect: Prospect;
  draft: ReturnType<typeof contactDraft>;
  /** Lo que cambió la persona; null: la sugerencia. */
  edited: string | null;
  onEdit: (text: string | null) => void;
  /** Se abrió WhatsApp con este mensaje. */
  onSent: (message: string) => void;
}

/** El mensaje para un negocio, que se puede cambiar, y el enlace que abre WhatsApp con él: lo envía la persona. */
export function MessageComposer({ prospect, draft, edited, onEdit, onSent }: MessageComposerProps) {
  const message = edited ?? draft.text;
  const choice = draft.choices.indexOf(message);
  const tooLong = message.trim().length > 2000;
  const url = getWhatsAppUrl(prospect.phone, DEFAULT_TIMEZONE, message.trim());
  return (
    <div className="space-y-3">
      {draft.previous && (
        <details className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
          <summary className="cursor-pointer font-medium">Mensaje anterior · {draft.previous.date || "Sin fecha"}</summary>
          <p className="mt-2 leading-relaxed break-words">{draft.previous.detail}</p>
        </details>
      )}
      <FormField label={draft.label} error={tooLong ? "Acorta el mensaje a 2.000 caracteres para guardarlo en el historial." : undefined} hint="Al abrir WhatsApp se registra el texto en el historial. Tú decides si lo envías.">
        {(field) => (
          <Textarea {...field} rows={5} placeholder="Escribe un mensaje para este negocio" value={message} onChange={(event) => onEdit(event.target.value)} />
        )}
      </FormField>
      <div className="flex flex-wrap items-center gap-2">
        {url && message.trim() && !tooLong ? (
          <Button asChild>
            <a href={url} target="_blank" rel="noopener noreferrer" onClick={() => onSent(message)}>
              <ExternalLink /> Abrir WhatsApp
            </a>
          </Button>
        ) : (
          <Button disabled><ExternalLink /> Abrir WhatsApp</Button>
        )}
        {choice >= 0 && draft.choices.length > 1 && (
          <Button variant="outline" onClick={() => onEdit(draft.choices[(choice + 1) % draft.choices.length])}>
            Otra sugerencia
          </Button>
        )}
        {choice < 0 && edited !== null && draft.text && edited !== draft.text && (
          <Button variant="ghost" onClick={() => onEdit(null)}>Restaurar sugerencia</Button>
        )}
      </div>
    </div>
  );
}
