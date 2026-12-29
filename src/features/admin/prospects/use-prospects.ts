import { MutationObserver, useIsMutating, useMutation, useQuery, useQueryClient, type MutationObserverOptions, type QueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "sonner";
import { readSpreadsheet } from "@/features/clients/import/read-spreadsheet";
import { queryKeys } from "@/hooks/queries/query-keys";
import { data, DataError } from "@/lib/data";
import type { ProspectOp, ProspectOptions, ProspectsSheet } from "@/types";
import { optionsOf, renameOps, type OptionsDraft } from "./options-draft";
import { applyOps, excelCells, opsOf, readBook, readSheet, type ProspectsBook } from "./prospects";
import { owesStatuses, statusesSent } from "./stale-sheet";
import templateUrl from "./plantilla-prospectos.xlsx?url";

/** Los prospectos como están: en el Excel del sistema (sus bytes y la versión de la que se parte al guardar) o en la hoja. */
export type StoredProspects =
  | { source: "excel"; version: string; bytes: Uint8Array<ArrayBuffer>; book: ProspectsBook }
  | { source: "sheet"; url: string; outdated: boolean; book: ProspectsBook };

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
export const prospectsBlob = (bytes: Uint8Array<ArrayBuffer>) => new Blob([bytes], { type: XLSX });

/** Lo configurado (spec 078): se pide una vez y vale para todo lo que se lee. */
export const optionsFor = (queryClient: QueryClient): Promise<ProspectOptions> =>
  queryClient.ensureQueryData({ queryKey: queryKeys.admin.prospectOptions, queryFn: () => data.admin.getProspectOptions(), staleTime: Infinity });

export async function readProspectsBook(bytes: Uint8Array<ArrayBuffer>, options: ProspectOptions): Promise<ProspectsBook> {
  return readBook((await readSpreadsheet(new File([bytes], "prospectos.xlsx"))).sheets, options);
}

const fromBase64 = (content: string) => Uint8Array.from(atob(content), (letter) => letter.charCodeAt(0));
/** Por partes: con el archivo entero de una vez hay navegadores que se quedan sin pila. */
function toBase64(bytes: Uint8Array): string {
  let text = "";
  for (let from = 0; from < bytes.length; from += 0x8000) text += String.fromCharCode(...bytes.subarray(from, from + 0x8000));
  return btoa(text);
}

/** Un Excel vacío, con las listas configuradas en sus celdas. */
async function blankWorkbook({ statuses, wrote, noteKinds }: ProspectOptions): Promise<Uint8Array<ArrayBuffer>> {
  const [response, { withLists }] = await Promise.all([fetch(templateUrl), import("./workbook")]);
  return withLists(new Uint8Array(await response.arrayBuffer()), { statuses, kinds: [wrote.name, ...noteKinds.map((kind) => kind.name)] });
}

/** Un Excel con todo lo de un libro (lo de la hoja de Google, al descargarlo o desconectarla). */
export async function workbookOf(book: ProspectsBook): Promise<Uint8Array<ArrayBuffer>> {
  const blank = await blankWorkbook(book.options);
  const { patchWorkbook } = await import("./workbook");
  return patchWorkbook(blank, excelCells(await readProspectsBook(blank, book.options), opsOf(book)));
}

const storedSheet = (sheet: ProspectsSheet, options: ProspectOptions): StoredProspects => ({ source: "sheet", url: sheet.url, outdated: sheet.outdated, book: readSheet(sheet, options) });

/** Con la hoja de Google, lo que cambian otras personas aparece solo mientras la página está a la vista. */
const SHEET_REFRESH_MS = 45_000;

const prospectsQuery = (queryClient: QueryClient) => ({
  queryKey: queryKeys.admin.prospects,
  queryFn: async (): Promise<StoredProspects | null> => {
    const [found, options] = await Promise.all([data.admin.getProspects(), optionsFor(queryClient)]);
    // Con cambios en camino, lo leído puede ser de antes: vale lo que hay en pantalla hasta que la hoja conteste.
    const shown = queryClient.getQueryData<StoredProspects | null>(queryKeys.admin.prospects);
    if (shown && waitingOps(queryClient).length > 0) return shown;
    if (!found) return null;
    if (found.source === "sheet") {
      if (!owesStatuses(found.outdated)) return storedSheet(found, options);
      // Recién publicado el código nuevo: se le pone la lista de estados. Si no se puede, se intenta en la próxima lectura.
      const updated = await data.admin.updateProspectsSheetStatuses().catch(() => null);
      if (updated) statusesSent();
      return storedSheet(updated ?? found, options);
    }
    const bytes = fromBase64(found.content);
    return { source: "excel", version: found.version, bytes, book: await readProspectsBook(bytes, options) };
  },
});

/** Los prospectos. Un Excel que ya no se entiende llega como error, con lo que hay que corregir. */
export function useProspects() {
  const queryClient = useQueryClient();
  return useQuery({
    ...prospectsQuery(queryClient),
    refetchInterval: (query) => (query.state.data?.source === "sheet" ? SHEET_REFRESH_MS : false),
  });
}

/** Para el Resumen (spec 080): sólo hace falta cuántos hay, así que la hoja se lee como mucho cada 10 minutos y sin reintentos. */
export function useProspectsOnce() {
  const queryClient = useQueryClient();
  return useQuery({ ...prospectsQuery(queryClient), staleTime: 10 * 60_000, retry: false, refetchOnWindowFocus: false });
}

type Save =
  /** Con la hoja de Google se ve al momento y se guarda detrás; el aviso sale solo. `wait`: muchos de una vez, espera la respuesta. */
  | { change: (book: ProspectsBook) => ProspectOp[]; wait?: true }
  /** Un Excel entero en lugar del que hay. */
  | { file: Uint8Array<ArrayBuffer> }
  /** Empezar con uno vacío. */
  | { blank: true }
  | { connect: string }
  | { disconnect: true };

const SAVING = ["admin", "prospects-save"];
const TOAST = "prospects-save";
/** Cada fallo, con su propio aviso: lo que se guarda después no lo tapa ni le quita el «Reintentar». */
let failures = 0;
/** Los cambios que ya se ven y la hoja todavía no confirma, y lo último que confirmó: si algo falla, se vuelve a eso. */
const planned = new WeakMap<Save, ProspectOp[]>();
const confirmed = new WeakMap<QueryClient, StoredProspects>();

function waitingOps(queryClient: QueryClient, except?: Save): ProspectOp[][] {
  const saves = queryClient.getMutationCache().findAll({ mutationKey: SAVING, status: "pending" });
  return saves.flatMap(({ state }) => {
    const ops = state.variables === except ? undefined : planned.get(state.variables as Save);
    return ops ? [ops] : [];
  });
}

/** Lo confirmado, con lo que sigue en camino encima. Si ya se cerró la sesión, nada: no vuelve a quedar en memoria. */
function show(queryClient: QueryClient, stored: StoredProspects, except: Save) {
  if (!queryClient.getQueryState(queryKeys.admin.prospects)) return void confirmed.delete(queryClient);
  const shown: StoredProspects = stored.source === "sheet" ? { ...stored, book: waitingOps(queryClient, except).reduce(applyOps, stored.book) } : stored;
  queryClient.setQueryData(queryKeys.admin.prospects, shown);
}

/** Google tarda unos segundos en contestar: el aviso de abajo dice si sigue guardando, si ya está o si falló. */
const isQuick = (input: Save) => "change" in input && !input.wait;

function saveOptions(queryClient: QueryClient): MutationObserverOptions<StoredProspects, Error, Save> {
  const storeExcel = async (bytes: Uint8Array<ArrayBuffer>, base: string | null): Promise<StoredProspects> => {
    const book = await readProspectsBook(bytes, await optionsFor(queryClient));
    const { version } = await data.admin.saveProspects({ base, content: toBase64(bytes) });
    return { source: "excel", version, bytes, book };
  };
  const stop = () => queryClient.cancelQueries({ queryKey: queryKeys.admin.prospects });
  return {
    mutationKey: SAVING,
    onMutate: async (input) => {
      if (!("change" in input) || input.wait) return;
      planned.delete(input);
      toast.loading("Guardando…", { id: TOAST, action: undefined });
      await stop();
      const stored = queryClient.getQueryData<StoredProspects | null>(queryKeys.admin.prospects);
      if (stored?.source !== "sheet") return;
      const ops = input.change(stored.book);
      if (waitingOps(queryClient, input).length === 0) confirmed.set(queryClient, stored);
      planned.set(input, ops);
      const shown: StoredProspects = { ...stored, book: applyOps(stored.book, ops) };
      queryClient.setQueryData(queryKeys.admin.prospects, shown);
    },
    mutationFn: async (input: Save): Promise<StoredProspects> => {
      const stored = queryClient.getQueryData<StoredProspects | null>(queryKeys.admin.prospects) ?? null;
      const options = await optionsFor(queryClient);
      if ("connect" in input) return storedSheet(await data.admin.connectProspectsSheet({ url: input.connect, ops: stored ? opsOf(stored.book) : [] }), options);
      if ("disconnect" in input) {
        // El Excel con lo de la hoja se arma antes. Si la hoja no se pudo leer, queda el último Excel del sistema.
        const bytes = stored ? await workbookOf(stored.book) : null;
        await data.admin.disconnectProspectsSheet();
        const before = await data.admin.getProspects();
        const excel = before?.source === "excel" ? before : null;
        if (bytes) return storeExcel(bytes, excel?.version ?? null);
        if (!excel) return storeExcel(await blankWorkbook(options), null);
        const old = fromBase64(excel.content);
        return { source: "excel", version: excel.version, bytes: old, book: await readProspectsBook(old, options) };
      }
      if ("blank" in input) return storeExcel(await blankWorkbook(options), null);
      if ("file" in input) return storeExcel(input.file, stored?.source === "excel" ? stored.version : null);
      const ops = planned.get(input);
      if (ops) return ops.length ? storedSheet(await data.admin.changeProspectsSheet(ops), options) : confirmed.get(queryClient)!;
      if (!stored) throw new DataError("conflict", "Todavía no hay prospectos.");
      const changes = input.change(stored.book);
      if (changes.length === 0) return stored;
      if (stored.source === "sheet") return storedSheet(await data.admin.changeProspectsSheet(changes), options);
      const { patchWorkbook } = await import("./workbook");
      return storeExcel(patchWorkbook(stored.bytes, excelCells(stored.book, changes)), stored.version);
    },
    // El segundo parte de lo que dejó el primero.
    scope: { id: "prospects" },
    onSuccess: async (stored, input) => {
      await stop();
      confirmed.set(queryClient, stored);
      show(queryClient, stored, input);
      if (isQuick(input) && waitingOps(queryClient, input).length === 0) toast.success("Guardado", { id: TOAST, action: undefined, duration: 2_500 });
    },
    onError: (error, input) => {
      const last = planned.has(input) ? confirmed.get(queryClient) : undefined;
      if (last) show(queryClient, last, input);
      // Pudo guardarse aunque no contestara a tiempo: se vuelve a leer.
      if ((last || (error instanceof DataError && error.code === "conflict")) && waitingOps(queryClient, input).length === 0) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.admin.prospects });
      }
      if (!isQuick(input)) return;
      const retry = () => void new MutationObserver(queryClient, saveOptions(queryClient)).mutate(input).catch(() => undefined);
      if (waitingOps(queryClient, input).length === 0) toast.dismiss(TOAST);
      toast.error("No se guardó el cambio", { id: `${TOAST}-${++failures}`, description: prospectsErrorText(error), duration: 20_000, className: "pointer-events-auto", action: { label: "Reintentar", onClick: retry } });
    },
  };
}

/**
 * Guarda, de uno en uno: unos cambios (`change` los calcula con lo que hay ahora), un archivo entero, o conectar y desconectar
 * la hoja de Google. Con la hoja, un cambio se ve al momento y se guarda detrás; si falla, la lista vuelve a lo último guardado y
 * el aviso deja reintentar. Un Excel se vuelve a leer antes de enviarlo: si no se entiende, no se guarda.
 */
export const useSaveProspects = () => useMutation(saveOptions(useQueryClient()));

/**
 * Guarda la configuración (spec 078) y la lleva a lo que ya hay: un estado, una prioridad o un próximo paso con otro nombre cambia
 * también en los negocios que lo tienen, y la lista de la celda en la hoja. Si los negocios no se pudieron cambiar, la
 * configuración vuelve a la de antes: así, aunque se cierre la ventana, se puede repetir.
 * Devuelve si la hoja se quedó con la lista anterior.
 */
export function useSaveProspectOptions() {
  const queryClient = useQueryClient();
  const save = useSaveProspects();
  return useMutation({
    mutationFn: async (draft: OptionsDraft): Promise<{ staleSheet: boolean }> => {
      const before = await optionsFor(queryClient);
      const store = async (options: ProspectOptions) => queryClient.setQueryData(queryKeys.admin.prospectOptions, await data.admin.saveProspectOptions(options));
      await store(optionsOf(draft));
      const stored = queryClient.getQueryData<StoredProspects | null>(queryKeys.admin.prospects);
      if (stored && renameOps(stored.book, draft).length > 0) {
        try {
          await save.mutateAsync({ change: (book) => renameOps(book, draft), wait: true });
        } catch (error) {
          await store(before).catch(() => undefined);
          throw error;
        }
      }
      let staleSheet = stored?.source === "sheet" && stored.outdated;
      if (stored?.source === "sheet" && !stored.outdated) await data.admin.updateProspectsSheetStatuses().catch(() => (staleSheet = true));
      await queryClient.invalidateQueries({ queryKey: queryKeys.admin.prospects });
      return { staleSheet };
    },
  });
}

/** Con el código nuevo ya pegado en la hoja, le pone la lista de estados de ahora (spec 078). */
export function useUpdateSheetStatuses() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => storedSheet(await data.admin.updateProspectsSheetStatuses(), await optionsFor(queryClient)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.prospects }),
  });
}

/** Mientras algo se guarda detrás, el navegador pregunta antes de cerrar la página. */
export function useWarnWhileSaving() {
  const saving = useIsMutating({ mutationKey: SAVING }) > 0;
  useEffect(() => {
    if (!saving) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saving]);
}

/** El mensaje de un error de aquí: los del Excel y los de la hoja ya dicen qué corregir. */
export const prospectsErrorText = (error: unknown) => (error instanceof Error && error.message ? error.message : "No se pudo guardar. Inténtalo de nuevo.");
