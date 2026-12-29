import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, ChevronDown, Plus, Trash2 } from "@/components/icons";
import { FormField } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import { countsAsReply } from "./prospect-figures";
import { draftOf, moved, newKind, newMessage, newPriority, newStatus, optionsOf, problemOf, usesOfPriority, usesOfStatus, withoutStatus, type DraftStatus, type OptionsDraft } from "./options-draft";
import type { ProspectsBook } from "./prospects";
import { prospectsErrorText, useSaveProspectOptions } from "./use-prospects";

interface ProspectOptionsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  book: ProspectsBook;
  /** Se guardó, pero la hoja tiene el código anterior: su lista de estados no cambió. */
  onOutdated: () => void;
}

/** Configurar los prospectos (spec 078): los estados y lo que sigue en cada uno, lo que se anota, las prioridades y los mensajes. */
export function ProspectOptionsDialog({ open, onOpenChange, book, onOutdated }: ProspectOptionsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[44rem] max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        {open && <OptionsForm book={book} onDone={() => onOpenChange(false)} onOutdated={onOutdated} />}
      </DialogContent>
    </Dialog>
  );
}

type Change = (change: Partial<OptionsDraft>) => void;
interface TabProps {
  draft: OptionsDraft;
  change: Change;
  book: ProspectsBook;
}

function OptionsForm({ book, onDone, onOutdated }: { book: ProspectsBook; onDone: () => void; onOutdated: () => void }) {
  const save = useSaveProspectOptions();
  const [draft, setDraft] = useState(() => draftOf(book.options));
  const [error, setError] = useState<string | null>(null);
  const change: Change = (next) => {
    setDraft((current) => ({ ...current, ...next }));
    setError(null);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const problem = problemOf(draft);
    if (problem) return setError(problem);
    save.mutate(draft, {
      onSuccess: ({ staleSheet }) => {
        toast.success("Configuración guardada");
        onDone();
        if (staleSheet) onOutdated();
      },
      onError: (failure) => setError(prospectsErrorText(failure)),
    });
  };
  const tab = { draft, change, book };

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <DialogHeader className="px-5 pt-5 pr-12">
        <DialogTitle>Configurar prospectos</DialogTitle>
        <DialogDescription>Si cambias un nombre, cambia también en los negocios que lo tienen.</DialogDescription>
      </DialogHeader>
      <Tabs defaultValue="statuses" className="min-h-0 flex-1 gap-0">
        <div className="overflow-x-auto px-5 py-4">
          <TabsList className="max-sm:h-auto! max-sm:w-full max-sm:flex-wrap">
            <TabsTrigger value="statuses">Estados</TabsTrigger>
            <TabsTrigger value="kinds">Anotar</TabsTrigger>
            <TabsTrigger value="priorities">Prioridad</TabsTrigger>
            <TabsTrigger value="messages">Mensajes</TabsTrigger>
            {draft.daily && <TabsTrigger value="daily">Lista del día</TabsTrigger>}
          </TabsList>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto border-t px-5 py-4 [scrollbar-gutter:stable]">
          <TabsContent value="statuses">
            <Statuses {...tab} />
          </TabsContent>
          <TabsContent value="kinds">
            <Kinds {...tab} />
          </TabsContent>
          <TabsContent value="priorities">
            <Priorities {...tab} />
          </TabsContent>
          <TabsContent value="messages">
            <Messages {...tab} />
          </TabsContent>
          <TabsContent value="daily">
            <Daily {...tab} />
          </TabsContent>
        </div>
      </Tabs>
      <div className="flex flex-wrap items-center justify-end gap-2 border-t px-5 py-4">
        {error && (
          <p role="alert" className="min-w-0 flex-1 basis-60 text-sm font-medium text-destructive">
            {error}
          </p>
        )}
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <SubmitButton loading={save.isPending} loadingText="Guardando…">
          Guardar
        </SubmitButton>
      </div>
    </form>
  );
}

const Hint = ({ children }: { children: ReactNode }) => <p className="mb-4 text-sm text-muted-foreground">{children}</p>;

function AddButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <Button type="button" variant="outline" size="sm" className="mt-3" onClick={onClick}>
      <Plus /> {children}
    </Button>
  );
}

const IconButton = ({ label, ...props }: { label: string } & React.ComponentProps<typeof Button>) => <Button type="button" variant="ghost" size="icon" aria-label={label} title={label} {...props} />;

/** Elegir un estado por su `id`; con `none`, también ninguno. */
function StatusSelect({ statuses, value, onChange, none, ...props }: { statuses: DraftStatus[]; value: string | null; onChange: (id: string | null) => void; none?: string; id?: string; "aria-label"?: string }) {
  return (
    <Select value={value ?? "none"} onValueChange={(next) => onChange(next === "none" ? null : next)}>
      <SelectTrigger {...props} className="w-full min-w-0">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {none && <SelectItem value="none">{none}</SelectItem>}
        {statuses.map((status) => (
          <SelectItem key={status.id} value={status.id}>
            {status.name || "Sin nombre"}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Lo que hace un estado, en pocas palabras. */
function summaryOf({ closed, step, days }: DraftStatus): string {
  if (closed) return "Cierra: no avisa más";
  if (!step.trim()) return "Sin próximo paso";
  const when = Number(days) > 0 ? `en ${plural(Number(days), "día", "días")}` : "el mismo día";
  return `${step.trim()}, ${when}`;
}

function Statuses({ draft, change, book }: TabProps) {
  const [opened, setOpened] = useState<string | null>(null);
  const set = (id: string, values: Partial<DraftStatus>) => change({ statuses: draft.statuses.map((status) => (status.id === id ? { ...status, ...values } : status)) });
  const add = () => {
    const status = newStatus();
    change({ statuses: [...draft.statuses, status] });
    setOpened(status.id);
  };
  return (
    <>
      <Hint>Van en el orden en que avanza un negocio. Al escribirle o anotar algo, el estado avanza; nunca retrocede.</Hint>
      <ul className="divide-y rounded-lg border">
        {draft.statuses.map((status, index) => {
          const isOpen = opened === status.id;
          return (
            <li key={status.id}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpened(isOpen ? null : status.id)}
                className="flex w-full cursor-pointer items-center gap-3 px-3 py-2.5 text-left outline-none hover:bg-muted/40 focus-visible:inset-ring-2 focus-visible:inset-ring-ring"
              >
                <span aria-hidden className={cn("size-4 shrink-0 rounded-full border", !status.color && "border-dashed")} style={{ backgroundColor: status.color ?? undefined }} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium [overflow-wrap:anywhere]">{status.name || "Estado nuevo"}</span>
                  <span className="block text-xs text-muted-foreground [overflow-wrap:anywhere]">{summaryOf(status)}</span>
                </span>
                <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", isOpen && "rotate-180")} aria-hidden />
              </button>
              {isOpen && (
                <StatusFields
                  status={status}
                  replied={status.replied ?? countsAsReply(optionsOf(draft), status.name.trim())}
                  set={(values) => set(status.id, values)}
                  move={(by) => change({ statuses: moved(draft.statuses, status.id, by) })}
                  first={index === 0}
                  last={index === draft.statuses.length - 1}
                  keep={keepReason(draft, status, usesOfStatus(book, status))}
                  onRemove={() => change(withoutStatus(draft, status.id))}
                />
              )}
            </li>
          );
        })}
      </ul>
      <AddButton onClick={add}>Agregar estado</AddButton>
      <FormField label="Un negocio nuevo entra como" className="mt-5 sm:max-w-xs">
        {(field) => <StatusSelect {...field} statuses={draft.statuses.filter((status) => !status.closed)} value={draft.initialStatus} onChange={(id) => change({ initialStatus: id ?? draft.initialStatus })} />}
      </FormField>
    </>
  );
}

/** Por qué no se puede quitar un estado; null si se puede. */
function keepReason(draft: OptionsDraft, status: DraftStatus, uses: number): string | null {
  if (uses > 0) return `Lo ${uses === 1 ? "tiene 1 negocio" : `tienen ${uses} negocios`}: cámbiale${uses === 1 ? "" : "s"} el estado antes de quitarlo.`;
  if (status.id === draft.initialStatus) return "Es con el que entra un negocio nuevo: elige otro abajo antes de quitarlo.";
  if (status.id === draft.wrote.status) return "Es al que pasa cuando le escribes: elige otro en «Anotar» antes de quitarlo.";
  return null;
}

interface StatusFieldsProps {
  status: DraftStatus;
  /** Lo elegido o, sin elegirlo, lo que se deduce. */
  replied: boolean;
  set: (values: Partial<DraftStatus>) => void;
  move: (by: -1 | 1) => void;
  first: boolean;
  last: boolean;
  keep: string | null;
  onRemove: () => void;
}

function StatusFields({ status, replied, set, move, first, last, keep, onRemove }: StatusFieldsProps) {
  const toggle = (id: string, label: string, checked: boolean, onChange: (value: boolean) => void) => (
    <div className="flex items-center justify-between gap-3 sm:col-span-2">
      <Label htmlFor={`${id}-${status.id}`} className="font-normal">
        {label}
      </Label>
      <Switch id={`${id}-${status.id}`} checked={checked} onCheckedChange={onChange} />
    </div>
  );
  return (
    <div className="grid items-start gap-4 border-t bg-muted/30 px-3 py-4 sm:grid-cols-2">
      <FormField label="Nombre">{(field) => <Input {...field} maxLength={40} autoFocus={!status.name} value={status.name} onChange={(event) => set({ name: event.target.value })} />}</FormField>
      <FormField label="Color en la hoja">
        {(field) => (
          <div className="flex items-center gap-2">
            <input
              {...field}
              type="color"
              value={status.color ?? "#ffffff"}
              onChange={(event) => set({ color: event.target.value })}
              className="h-9 w-14 cursor-pointer rounded-md border bg-background p-1 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            />
            {status.color ? (
              <Button type="button" variant="ghost" size="sm" onClick={() => set({ color: null })}>
                Quitar color
              </Button>
            ) : (
              <span className="text-xs text-muted-foreground">Sin color</span>
            )}
          </div>
        )}
      </FormField>
      {!status.closed && (
        <>
          <FormField label="Próximo paso" optional>
            {(field) => <Input {...field} maxLength={200} value={status.step} onChange={(event) => set({ step: event.target.value })} />}
          </FormField>
          <FormField label="En cuántos días" hint="0 es el mismo día. Si cae domingo, pasa al lunes.">
            {(field) => <Input {...field} type="number" inputMode="numeric" min={0} max={365} disabled={!status.step.trim()} value={status.days} onChange={(event) => set({ days: event.target.value })} />}
          </FormField>
        </>
      )}
      {toggle("cierra", "Ya no hay nada que hacer: va al final y no avisa", status.closed, (closed) => set({ closed }))}
      {toggle("resalta", "Resaltarlo en la lista", status.highlighted, (highlighted) => set({ highlighted }))}
      {toggle("respuesta", "Significa que respondió: cuenta en las gráficas", replied, (replied) => set({ replied }))}
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
        <Button type="button" variant="outline" size="sm" disabled={first} onClick={() => move(-1)}>
          <ArrowUp /> Subir
        </Button>
        <Button type="button" variant="outline" size="sm" disabled={last} onClick={() => move(1)}>
          <ArrowDown /> Bajar
        </Button>
        <Button type="button" variant="ghost" size="sm" className="ml-auto text-destructive hover:text-destructive" disabled={keep !== null} onClick={onRemove}>
          <Trash2 /> Quitar
        </Button>
        {keep && <p className="basis-full text-xs text-muted-foreground">{keep}</p>}
      </div>
    </div>
  );
}

function Kinds({ draft, change }: TabProps) {
  const set = (id: string, values: Partial<OptionsDraft["noteKinds"][number]>) => change({ noteKinds: draft.noteKinds.map((kind) => (kind.id === id ? { ...kind, ...values } : kind)) });
  const row = "grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_2.25rem] items-center gap-2 max-sm:[&_input]:px-2";
  return (
    <>
      <Hint>Lo que eliges en «Anotar algo» y a qué estado pasa el negocio. El próximo paso sale de ese estado.</Hint>
      <div className={cn(row, "pb-2 text-xs font-medium text-muted-foreground")}>
        <span>Qué pasó</span>
        <span>Pasa a</span>
      </div>
      <ul className="space-y-2">
        <li className={row}>
          <Input aria-label="Cómo se anota al escribirle por WhatsApp" maxLength={40} value={draft.wrote.name} onChange={(event) => change({ wrote: { ...draft.wrote, name: event.target.value } })} />
          <StatusSelect aria-label="Estado al escribirle por WhatsApp" statuses={draft.statuses} value={draft.wrote.status} onChange={(id) => change({ wrote: { ...draft.wrote, status: id ?? draft.wrote.status } })} />
          <span className="col-span-full text-xs text-muted-foreground">Ésta se anota sola al escribirle por WhatsApp.</span>
        </li>
        {draft.noteKinds.map((kind) => (
          <li key={kind.id} className={row}>
            <Input aria-label="Nombre de la anotación" maxLength={40} value={kind.name} onChange={(event) => set(kind.id, { name: event.target.value })} />
            <StatusSelect aria-label={`Estado con «${kind.name || "la anotación"}»`} statuses={draft.statuses} value={kind.status} onChange={(status) => set(kind.id, { status })} none="No cambia" />
            <IconButton label={`Quitar «${kind.name || "la anotación"}»`} disabled={draft.noteKinds.length === 1} onClick={() => change({ noteKinds: draft.noteKinds.filter((other) => other.id !== kind.id) })}>
              <Trash2 />
            </IconButton>
          </li>
        ))}
      </ul>
      <AddButton onClick={() => change({ noteKinds: [...draft.noteKinds, newKind()] })}>Agregar anotación</AddButton>
    </>
  );
}

function Priorities({ draft, change, book }: TabProps) {
  const set = (priorities: OptionsDraft["priorities"]) => change({ priorities });
  return (
    <>
      <Hint>De la que más importa a la que menos: con la primera, el negocio sale antes en la lista.</Hint>
      <ul className="space-y-2">
        {draft.priorities.map((priority, index) => {
          const uses = usesOfPriority(book, priority.was);
          const label = priority.name || "la prioridad";
          return (
            <li key={priority.id} className="flex items-center gap-1">
              <Input
                aria-label="Nombre de la prioridad"
                className="mr-1 min-w-0 flex-1 sm:max-w-xs"
                maxLength={20}
                value={priority.name}
                onChange={(event) => set(draft.priorities.map((other) => (other.id === priority.id ? { ...other, name: event.target.value } : other)))}
              />
              <IconButton label={`Subir «${label}»`} disabled={index === 0} onClick={() => set(moved(draft.priorities, priority.id, -1))}>
                <ArrowUp />
              </IconButton>
              <IconButton label={`Bajar «${label}»`} disabled={index === draft.priorities.length - 1} onClick={() => set(moved(draft.priorities, priority.id, 1))}>
                <ArrowDown />
              </IconButton>
              <IconButton
                label={uses > 0 ? `No se puede quitar «${label}»: ${plural(uses, "negocio la tiene", "negocios la tienen")}` : `Quitar «${label}»`}
                disabled={uses > 0 || draft.priorities.length === 1}
                onClick={() => set(draft.priorities.filter((other) => other.id !== priority.id))}
              >
                <Trash2 />
              </IconButton>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-muted-foreground">Una que ya tiene algún negocio no se puede quitar, pero sí cambiarle el nombre.</p>
      <AddButton onClick={() => set([...draft.priorities, newPriority()])}>Agregar prioridad</AddButton>
    </>
  );
}

/** De lunes a domingo, con el número de cada día. */
const DAYS = [
  [1, "Lunes"],
  [2, "Martes"],
  [3, "Miércoles"],
  [4, "Jueves"],
  [5, "Viernes"],
  [6, "Sábado"],
  [0, "Domingo"],
] as const;

function Daily({ draft: { daily }, change }: TabProps) {
  if (!daily) return null;
  const set = (values: Partial<typeof daily>) => change({ daily: { ...daily, ...values } });
  return (
    <div className="grid gap-5">
      <p className="text-sm text-muted-foreground">A cuántos escribirles en un día. Primero van los nuevos, con sus lugares reservados, y después los seguimientos. Pocos al día cuidan tu número.</p>
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <FormField label="Negocios al día" hint="Hasta 30.">
          {(field) => <Input {...field} type="number" inputMode="numeric" min={1} max={30} value={daily.limit} onChange={(event) => set({ limit: event.target.value })} />}
        </FormField>
        <FormField label="Reservados para nuevos" hint="Los que faltan por contactar. Si no alcanzan, siguen los seguimientos.">
          {(field) => <Input {...field} type="number" inputMode="numeric" min={0} max={30} value={daily.maxNew} onChange={(event) => set({ maxNew: event.target.value })} />}
        </FormField>
      </div>
      <div className="flex items-center justify-between gap-4 border-t pt-5">
        <Label htmlFor="daily-notify">Avisarme en el celular</Label>
        <Switch id="daily-notify" checked={daily.notify} onCheckedChange={(notify) => set({ notify })} />
      </div>
      {daily.notify && (
        <>
          <FormField label="Hora" hint="De Ecuador. Puede llegar unos minutos después." className="sm:max-w-48">
            {(field) => <Input {...field} type="time" value={daily.time} onChange={(event) => set({ time: event.target.value })} />}
          </FormField>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Días</legend>
            <div className="flex flex-wrap gap-2">
              {DAYS.map(([day, name]) => {
                const on = daily.days.includes(day);
                return (
                  <Button key={day} type="button" size="sm" variant={on ? "default" : "outline"} aria-pressed={on} onClick={() => set({ days: on ? daily.days.filter((other) => other !== day) : [...daily.days, day] })}>
                    {name}
                  </Button>
                );
              })}
            </div>
          </fieldset>
        </>
      )}
    </div>
  );
}

function Messages(props: TabProps) {
  return (
    <Tabs defaultValue="intro" className="gap-4">
      <TabsList className="w-full">
        <TabsTrigger value="intro">Primer contacto</TabsTrigger>
        <TabsTrigger value="follow">Seguimiento</TabsTrigger>
      </TabsList>
      <TabsContent value="intro"><IntroMessages {...props} /></TabsContent>
      <TabsContent value="follow"><FollowUpMessages {...props} /></TabsContent>
    </Tabs>
  );
}

function FollowUpMessages({ draft, change }: TabProps) {
  const [chosen, setChosen] = useState(draft.wrote.status);
  const statuses = draft.statuses.filter((status) => !status.closed && status.id !== draft.initialStatus);
  const status = statuses.find(({ id }) => id === chosen) ?? statuses[0];
  if (!status) return <Hint>Agrega un estado abierto para hacer seguimiento después del primer contacto.</Hint>;
  const messages = status.followUpMessages ?? [];
  const update = (followUpMessages: string[]) =>
    change({ statuses: draft.statuses.map((item) => item.id === status.id ? { ...item, followUpMessages } : item) });

  return (
    <div className="grid gap-4">
      <FormField label="Estado del prospecto">
        {(field) => <StatusSelect {...field} statuses={statuses} value={status.id} onChange={(id) => setChosen(id ?? status.id)} />}
      </FormField>
      <p className="text-sm text-muted-foreground">
        Se propone el primer mensaje que aún no aparece en el historial de ese negocio. Si se agotan, puedes escribir uno a mano.
        Usa {"{nombre}"} para el negocio y {"{remitente}"} para tu nombre.
      </p>
      {messages.map((text, index) => (
        <div key={index} className="grid gap-1">
          <div className="flex items-center justify-between">
            <Label htmlFor={`follow-${index}`}>Mensaje {index + 1}</Label>
            <IconButton label={`Quitar mensaje ${index + 1}`} onClick={() => update(messages.filter((_, at) => at !== index))}>
              <Trash2 />
            </IconButton>
          </div>
          <Textarea id={`follow-${index}`} rows={3} maxLength={2000} value={text}
            onChange={(event) => update(messages.map((previous, at) => at === index ? event.target.value : previous))} />
        </div>
      ))}
      {messages.length < 5 && (
        <Button type="button" variant="outline" className="justify-self-start" onClick={() => update([...messages, ""])}>
          <Plus /> Agregar mensaje
        </Button>
      )}
    </div>
  );
}

function IntroMessages({ draft, change }: TabProps) {
  const [chosen, setChosen] = useState(draft.messages[0].id);
  const message = draft.messages.find((one) => one.id === chosen) ?? draft.messages[0];
  const set = (values: Partial<typeof message>) => change({ messages: draft.messages.map((one) => (one.id === message.id ? { ...one, ...values } : one)) });
  const add = () => {
    // Parte del mensaje de las demás, para cambiarlo.
    const created = newMessage(draft.messages.find((one) => one.rest)?.text ?? "");
    change({ messages: [created, ...draft.messages] });
    setChosen(created.id);
  };
  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">El primer mensaje que se propone al escribirle, según su especialidad. Lo puedes cambiar antes de enviarlo.</p>
      <div className="flex items-end gap-2">
        <FormField label="Mensaje para" className="min-w-0 flex-1">
          {(field) => (
            <Select value={message.id} onValueChange={setChosen}>
              <SelectTrigger {...field} className="w-full min-w-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {draft.messages.map((one) => (
                  <SelectItem key={one.id} value={one.id}>
                    {one.name || "Mensaje nuevo"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FormField>
        <Button type="button" variant="outline" onClick={add}>
          <Plus /> Agregar
        </Button>
      </div>
      <div className="grid items-start gap-4 border-t pt-4 sm:grid-cols-2">
        <FormField label="Nombre">{(field) => <Input {...field} maxLength={60} value={message.name} onChange={(event) => set({ name: event.target.value })} />}</FormField>
        {message.rest ? (
          <p className="self-end text-sm sm:pb-2 text-muted-foreground">Vale para las especialidades que no tienen el suyo.</p>
        ) : (
          <FormField label="Palabras de la especialidad" hint="Separadas por comas: «odonto, dent» vale para Odontología y Dental.">
            {(field) => <Input {...field} value={message.words} onChange={(event) => set({ words: event.target.value })} />}
          </FormField>
        )}
        <FormField label="Texto" className="sm:col-span-2" hint="{nombre} pone el nombre del negocio y {remitente}, el tuyo.">
          {(field) => <Textarea {...field} rows={12} maxLength={2000} value={message.text} onChange={(event) => set({ text: event.target.value })} />}
        </FormField>
      </div>
      {!message.rest && (
        <Button type="button" variant="ghost" size="sm" className="justify-self-start text-destructive hover:text-destructive" onClick={() => change({ messages: draft.messages.filter((one) => one.id !== message.id) })}>
          <Trash2 /> Quitar este mensaje
        </Button>
      )}
    </div>
  );
}
