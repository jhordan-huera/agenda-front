import type { ProspectDaily, ProspectOp, ProspectOptions } from "@/types";
import { joinNotes, splitNotes } from "@/lib/prospect-priority";
import type { ProspectsBook } from "./prospects";

/**
 * La configuración de los prospectos (spec 078) mientras se cambia, sin React. Cada estado y cada prioridad lleva un `id`, para que
 * cambiarle el nombre no pierda quién lo usa, y lo que era (`was`), para cambiarlo también en los negocios.
 */
export interface DraftStatus {
  id: string;
  was: { name: string; step: string } | null;
  name: string;
  color: string | null;
  highlighted: boolean;
  closed: boolean;
  /** Sin elegirlo, vale lo que deduce `countsAsReply`. */
  replied?: boolean;
  /** Vacío: sin próximo paso. */
  step: string;
  days: string;
  followUpMessages?: string[];
}

export interface OptionsDraft {
  statuses: DraftStatus[];
  /** Estos tres, por el `id` del estado. */
  initialStatus: string;
  wrote: { name: string; status: string };
  noteKinds: { id: string; name: string; status: string | null }[];
  priorities: { id: string; was: string | null; name: string }[];
  /** `words`, separadas por comas. `rest`: el de las demás especialidades, que no lleva. */
  messages: { id: string; rest: boolean; name: string; words: string; text: string }[];
  /** La lista del día (spec 079), con las cantidades como se escriben. */
  daily?: Omit<ProspectDaily, "limit" | "maxNew"> & { limit: string; maxNew: string };
}

const newId = () => crypto.randomUUID();

export function draftOf(options: ProspectOptions): OptionsDraft {
  const statuses = options.statuses.map(
    ({ followUp, ...status }): DraftStatus => ({ ...status, id: newId(), was: { name: status.name, step: followUp?.step ?? "" }, step: followUp?.step ?? "", days: String(followUp?.days ?? "") }),
  );
  const idOf = (name: string | null) => statuses.find((status) => status.name === name)?.id ?? null;
  return {
    statuses,
    initialStatus: idOf(options.initialStatus) ?? "",
    wrote: { name: options.wrote.name, status: idOf(options.wrote.status) ?? "" },
    noteKinds: options.noteKinds.map((kind) => ({ id: newId(), name: kind.name, status: idOf(kind.status) })),
    priorities: options.priorities.map((name) => ({ id: newId(), was: name, name })),
    messages: options.messages.map(({ name, words, text }) => ({ id: newId(), rest: words.length === 0, name, words: words.join(", "), text })),
    daily: options.daily && { ...options.daily, limit: String(options.daily.limit), maxNew: String(options.daily.maxNew) },
  };
}

export const newStatus = (): DraftStatus => ({ id: newId(), was: null, name: "", color: null, highlighted: false, closed: false, step: "", days: "", followUpMessages: [] });
export const newKind = () => ({ id: newId(), name: "", status: null });
export const newPriority = () => ({ id: newId(), was: null, name: "" });
export const newMessage = (text: string) => ({ id: newId(), rest: false, name: "", words: "", text });

export function optionsOf(draft: OptionsDraft): ProspectOptions {
  const nameOf = (id: string | null) => draft.statuses.find((status) => status.id === id)?.name.trim() ?? "";
  return {
    statuses: draft.statuses.map(({ name, color, highlighted, closed, replied, step, days, followUpMessages }) => ({
      name: name.trim(),
      color,
      highlighted,
      closed,
      ...(replied === undefined ? {} : { replied }),
      followUp: closed || !step.trim() ? null : { step: step.trim(), days: Number(days) },
      followUpMessages: followUpMessages?.map((text) => text.trim()).filter(Boolean),
    })),
    initialStatus: nameOf(draft.initialStatus),
    wrote: { name: draft.wrote.name.trim(), status: nameOf(draft.wrote.status) },
    noteKinds: draft.noteKinds.map(({ name, status }) => ({ name: name.trim(), status: status === null ? null : nameOf(status) })),
    priorities: draft.priorities.map(({ name }) => name.trim()),
    messages: draft.messages.map(({ rest, name, words, text }) => ({ name: name.trim(), words: rest ? [] : wordsOf(words), text: text.trim() })),
    ...(draft.daily && { daily: { ...draft.daily, limit: Number(draft.daily.limit), maxNew: Number(draft.daily.maxNew) } }),
  };
}

const wordsOf = (text: string) =>
  text
    .split(",")
    .map((word) => word.trim())
    .filter(Boolean);

/** Lo que se puede avisar antes de guardar; lo demás lo dice la API. */
export function problemOf(draft: OptionsDraft): string | null {
  const empty = draft.statuses.find((status) => !status.closed && status.id !== draft.initialStatus && status.followUpMessages?.some((text) => !text.trim()));
  if (empty) return `Completa o quita el mensaje vacío de «${empty.name}» en Mensajes → Seguimiento.`;
  const wordless = draft.messages.find((message) => !message.rest && wordsOf(message.words).length === 0);
  if (wordless) return `Escribe las palabras de la especialidad del mensaje «${wordless.name.trim() || "sin nombre"}».`;
  if (draft.daily && (!draft.daily.limit.trim() || !draft.daily.maxNew.trim())) return "Escribe cuántos negocios al día, en «Lista del día».";
  return null;
}

/** Cuántos negocios tienen ese estado o esa prioridad: mientras haya, no se puede quitar. */
export const usesOfStatus = (book: ProspectsBook | null, status: DraftStatus) => book?.prospects.filter((prospect) => status.was !== null && prospect.status === status.was.name).length ?? 0;
export const usesOfPriority = (book: ProspectsBook | null, was: string | null) => book?.prospects.filter((prospect) => was !== null && prospect.priority === was).length ?? 0;

/** Los estados sin uno, y lo que apuntaba a él. Quien entra a la lista y quien recibe un mensaje siempre tienen uno. */
export function withoutStatus(draft: OptionsDraft, id: string): OptionsDraft {
  return {
    ...draft,
    statuses: draft.statuses.filter((status) => status.id !== id),
    noteKinds: draft.noteKinds.map((kind) => (kind.status === id ? { ...kind, status: null } : kind)),
  };
}

/** El mismo orden con uno movido un lugar. */
export function moved<T extends { id: string }>(items: T[], id: string, by: -1 | 1): T[] {
  const from = items.findIndex((item) => item.id === id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= items.length) return items;
  const next = [...items];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

/** Los cambios en los negocios por lo que ahora se llama de otra forma. El historial queda como se escribió. */
export function renameOps(book: ProspectsBook, draft: OptionsDraft): ProspectOp[] {
  const renamed = (pairs: [string | undefined, string][]) => new Map(pairs.filter((pair): pair is [string, string] => !!pair[0] && !!pair[1] && pair[0] !== pair[1]));
  const statuses = renamed(draft.statuses.map((status) => [status.was?.name, status.name.trim()]));
  const steps = renamed(draft.statuses.map((status) => [status.was?.step, status.closed ? "" : status.step.trim()]));
  const priorities = renamed(draft.priorities.map((priority) => [priority.was ?? undefined, priority.name.trim()]));
  const before = draft.priorities.flatMap((priority) => priority.was ?? []);
  const known = [...new Set([...before, ...book.options.priorities])];
  return book.prospects.flatMap((prospect): ProspectOp[] => {
    // Las notas como están escritas: el libro pudo leerse con las prioridades de antes o con las nuevas.
    const { priority, notes } = splitNotes(joinNotes(prospect.priority, prospect.notes, known), before);
    const written = prospect.stored?.nextStep ?? prospect.nextStep;
    const values = {
      ...(statuses.has(prospect.status) && { status: statuses.get(prospect.status) }),
      ...(steps.has(written) && { nextStep: steps.get(written) }),
      ...(priority && priorities.has(priority) && { notes: joinNotes(priorities.get(priority)!, notes, known) }),
    };
    return Object.keys(values).length ? [{ op: "set", type: prospect.type, name: prospect.name, values }] : [];
  });
}
