import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { ExternalLink, MessageCircle, Plus } from "@/components/icons";
import { FormField } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { DEFAULT_TIMEZONE } from "@/lib/constants/app";
import { getWhatsAppUrl } from "@/lib/whatsapp";
import type { ISODate } from "@/types";
import { CopyPhone } from "./copy-phone";
import { PriorityField } from "./priority-field";
import { editProspect, firstMessage, historyOf, nextFor, NOTE_KINDS, noteAbout, STATUSES, wroteTo, type Prospect, type ProspectsBook } from "./prospects";
import { prospectsErrorText, useSaveProspects } from "./use-prospects";

interface ProspectDialogProps {
  book: ProspectsBook;
  prospect: Prospect | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  today: ISODate;
  /** El nombre de quien escribe, para el mensaje. */
  sender: string;
}

/** La ficha de un negocio (spec 075), en una ventana centrada: escribirle, anotar, su estado y su historial. */
export function ProspectDialog({ book, prospect, open, onOpenChange, today, sender }: ProspectDialogProps) {
  if (!prospect) return null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] gap-0 overflow-y-auto p-0 sm:max-w-lg" overlayClassName="bg-black/30 supports-backdrop-filter:backdrop-blur-sm dark:bg-black/60">
        <div className="space-y-1.5 px-5 pt-5 pr-12 pb-4">
          <DialogTitle className="text-lg leading-tight font-semibold break-words">{prospect.name}</DialogTitle>
          <DialogDescription>{[prospect.type, prospect.zone].filter(Boolean).join(" · ") || "Sin tipo ni zona"}</DialogDescription>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <CopyPhone prospect={prospect} />
            {/^https?:\/\//i.test(prospect.website) && (
              <a href={prospect.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-primary hover:underline">
                <ExternalLink className="size-4" aria-hidden /> Su página
              </a>
            )}
          </p>
        </div>
        {/* Con otro contenido en el Excel (se guardó o se recargó), los campos vuelven a empezar de lo guardado. */}
        <Contact key={`contacto-${prospect.name}`} prospect={prospect} today={today} sender={sender} />
        <Tracking key={[prospect.name, prospect.status, prospect.nextStep, prospect.nextDate, prospect.priority, prospect.notes].join("|")} prospect={prospect} today={today} />
        <History book={book} name={prospect.name} />
      </DialogContent>
    </Dialog>
  );
}

function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="space-y-3 border-t px-5 py-4">
      {title && <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{title}</h3>}
      {children}
    </section>
  );
}

function Contact({ prospect, today, sender }: { prospect: Prospect; today: ISODate; sender: string }) {
  const save = useSaveProspects();
  const [panel, setPanel] = useState<"message" | "note" | null>(null);
  const [message, setMessage] = useState(() => firstMessage(prospect, sender));
  const [kind, setKind] = useState<string>(NOTE_KINDS[0]);
  const [detail, setDetail] = useState("");
  const url = getWhatsAppUrl(prospect.phone, DEFAULT_TIMEZONE, message.trim());

  const sent = () => {
    setPanel(null);
    save.mutate(
      { change: (book) => wroteTo(book, prospect.name, message, today) },
      { onSuccess: () => toast.success("Quedó anotado en su historial"), onError: (error) => toast.error(prospectsErrorText(error)) },
    );
  };
  const addNote = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(
      { change: (book) => noteAbout(book, prospect.name, kind, detail, today) },
      {
        onSuccess: () => {
          toast.success("Anotado");
          setDetail("");
          setPanel(null);
        },
        onError: (error) => toast.error(prospectsErrorText(error)),
      },
    );
  };

  return (
    <Section>
      <div className="flex flex-wrap gap-2">
        {url && (
          <Button variant={panel === "note" ? "outline" : "default"} aria-expanded={panel === "message"} onClick={() => setPanel(panel === "message" ? null : "message")}>
            <MessageCircle /> Escribirle por WhatsApp
          </Button>
        )}
        <Button variant="outline" aria-expanded={panel === "note"} onClick={() => setPanel(panel === "note" ? null : "note")}>
          <Plus /> Anotar algo
        </Button>
      </div>
      {!url && <p className="text-sm text-muted-foreground">Sin un celular válido no se le puede escribir: corrígelo en el Excel o en la hoja.</p>}
      {panel === "message" && url && (
        <div className="space-y-3">
          <FormField label="Mensaje" hint="Se abre tu WhatsApp con este texto y lo envías tú. Aquí queda anotado.">
            {(field) => <Textarea {...field} rows={8} value={message} onChange={(event) => setMessage(event.target.value)} />}
          </FormField>
          <Button asChild>
            <a href={url} target="_blank" rel="noopener noreferrer" onClick={sent}>
              <ExternalLink /> Abrir WhatsApp
            </a>
          </Button>
        </div>
      )}
      {panel === "note" && (
        <form onSubmit={addNote} className="space-y-3">
          <FormField label="Qué pasó">
            {(field) => (
              <Select value={kind} onValueChange={setKind}>
                <SelectTrigger {...field} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {NOTE_KINDS.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
          <FormField label="Detalle">{(field) => <Textarea {...field} rows={3} maxLength={500} value={detail} onChange={(event) => setDetail(event.target.value)} />}</FormField>
          <SubmitButton loading={save.isPending} loadingText="Guardando…" disabled={!detail.trim()}>
            Anotar
          </SubmitButton>
        </form>
      )}
    </Section>
  );
}

function Tracking({ prospect, today }: { prospect: Prospect; today: ISODate }) {
  const save = useSaveProspects();
  const [values, setValues] = useState({ status: prospect.status, nextStep: prospect.nextStep, nextDate: prospect.nextDate ?? "", priority: prospect.priority, notes: prospect.notes });
  const set = (change: Partial<typeof values>) => setValues((current) => ({ ...current, ...change }));
  // Al cambiar el estado, lo que sigue y su fecha salen solos; se pueden cambiar antes de guardar.
  const setStatus = (status: string) => {
    const next = nextFor(status, { nextStep: values.nextStep.trim(), nextDate: values.nextDate || null }, today);
    set({ status, nextStep: next.nextStep, nextDate: next.nextDate ?? "" });
  };
  const dirty =
    values.status !== prospect.status ||
    values.nextStep !== prospect.nextStep ||
    values.nextDate !== (prospect.nextDate ?? "") ||
    values.priority !== prospect.priority ||
    values.notes !== prospect.notes;
  // Un estado escrito a mano en el Excel sigue en la lista mientras lo tenga.
  const statuses = (STATUSES as readonly string[]).includes(prospect.status) ? STATUSES : [prospect.status, ...STATUSES];

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(
      { change: (book) => editProspect(book, prospect.name, { ...values, nextStep: values.nextStep.trim(), notes: values.notes.trim(), nextDate: values.nextDate || null }, today) },
      { onSuccess: () => toast.success("Guardado"), onError: (error) => toast.error(prospectsErrorText(error)) },
    );
  };

  return (
    <Section title="Seguimiento">
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <FormField label="Estado">
          {(field) => (
            <Select value={values.status} onValueChange={setStatus}>
              <SelectTrigger {...field} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {statuses.map((status) => (
                  <SelectItem key={status} value={status}>
                    {status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FormField>
        <PriorityField value={values.priority} onChange={(priority) => set({ priority })} />
        <FormField label="Próximo paso">
          {(field) => <Input {...field} maxLength={200} placeholder="Volver a escribirle" value={values.nextStep} onChange={(event) => set({ nextStep: event.target.value })} />}
        </FormField>
        <FormField label="Cuándo">{(field) => <Input {...field} type="date" value={values.nextDate} onChange={(event) => set({ nextDate: event.target.value })} />}</FormField>
        <FormField label="Notas" className="sm:col-span-2">
          {(field) => <Textarea {...field} rows={3} maxLength={1000} value={values.notes} onChange={(event) => set({ notes: event.target.value })} />}
        </FormField>
        <SubmitButton className="sm:col-span-2 sm:justify-self-start" loading={save.isPending} loadingText="Guardando…" disabled={!dirty}>
          Guardar
        </SubmitButton>
      </form>
    </Section>
  );
}

function History({ book, name }: { book: ProspectsBook; name: string }) {
  const entries = historyOf(book, name);
  return (
    <Section title="Historial">
      {entries.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no le has escrito.</p>
      ) : (
        <ol className="space-y-3">
          {entries.map((entry) => (
            <li key={entry.row} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-3 text-sm">
              <span className="text-xs leading-5 text-muted-foreground tabular-nums">{entry.date || "Sin fecha"}</span>
              <span className="min-w-0 break-words">
                <span className="font-medium">{entry.what || "Nota"}</span>
                {entry.detail && <span className="line-clamp-4 text-muted-foreground">{entry.detail}</span>}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Section>
  );
}
