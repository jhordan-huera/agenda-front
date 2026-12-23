import { MutationObserver, useIsMutating, useMutation, useQuery, useQueryClient, type MutationObserverOptions, type QueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "sonner";
import { readSpreadsheet } from "@/features/clients/import/read-spreadsheet";
import { queryKeys } from "@/hooks/queries/query-keys";
import { data, DataError } from "@/lib/data";
import type { ProspectOp, ProspectsSheet } from "@/types";
import { applyOps, excelCells, opsOf, readBook, readSheet, type ProspectsBook } from "./prospects";
import templateUrl from "./plantilla-prospectos.xlsx?url";

/** Los prospectos como están: en el Excel del sistema (sus bytes y la versión de la que se parte al guardar) o en la hoja. */
export type StoredProspects =
  | { source: "excel"; version: string; bytes: Uint8Array<ArrayBuffer>; book: ProspectsBook }
  | { source: "sheet"; url: string; book: ProspectsBook };

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
export const prospectsBlob = (bytes: Uint8Array<ArrayBuffer>) => new Blob([bytes], { type: XLSX });

export async function readProspectsBook(bytes: Uint8Array<ArrayBuffer>): Promise<ProspectsBook> {
  return readBook((await readSpreadsheet(new File([bytes], "prospectos.xlsx"))).sheets);
}

const fromBase64 = (content: string) => Uint8Array.from(atob(content), (letter) => letter.charCodeAt(0));
/** Por partes: con el archivo entero de una vez hay navegadores que se quedan sin pila. */
function toBase64(bytes: Uint8Array): string {
  let text = "";
  for (let from = 0; from < bytes.length; from += 0x8000) text += String.fromCharCode(...bytes.subarray(from, from + 0x8000));
  return btoa(text);
}

export const templateBytes = async () => new Uint8Array(await (await fetch(templateUrl)).arrayBuffer());

/** Un Excel con todo lo de un libro (lo de la hoja de Google, al descargarlo o desconectarla). */
export async function workbookOf(book: ProspectsBook): Promise<Uint8Array<ArrayBuffer>> {
  const template = await templateBytes();
  const { patchWorkbook } = await import("./workbook");
  return patchWorkbook(template, excelCells(await readProspectsBook(template), opsOf(book)));
}

const storedSheet = (sheet: ProspectsSheet): StoredProspects => ({ source: "sheet", url: sheet.url, book: readSheet(sheet) });

/** Con la hoja de Google, lo que cambian otras personas aparece solo mientras la página está a la vista. */
const SHEET_REFRESH_MS = 45_000;

/** Los prospectos. Un Excel que ya no se entiende llega como error, con lo que hay que corregir. */
export function useProspects() {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: queryKeys.admin.prospects,
    queryFn: async (): Promise<StoredProspects | null> => {
      const found = await data.admin.getProspects();
      // Con cambios en camino, lo leído puede ser de antes: vale lo que hay en pantalla hasta que la hoja conteste.
      const shown = queryClient.getQueryData<StoredProspects | null>(queryKeys.admin.prospects);
      if (shown && waitingOps(queryClient).length > 0) return shown;
      if (!found) return null;
      if (found.source === "sheet") return storedSheet(found);
      const bytes = fromBase64(found.content);
      return { source: "excel", version: found.version, bytes, book: await readProspectsBook(bytes) };
    },
    refetchInterval: (query) => (query.state.data?.source === "sheet" ? SHEET_REFRESH_MS : false),
  });
}

type Save =
  /** Con la hoja de Google se ve al momento y se guarda detrás; el aviso sale solo. `wait`: muchos de una vez, espera la respuesta. */
  | { change: (book: ProspectsBook) => ProspectOp[]; wait?: true }
  /** Un Excel entero en lugar del que hay. */
  | { file: Uint8Array<ArrayBuffer> }
  | { connect: string }
  | { disconnect: true };

const SAVING = ["admin", "prospects-save"];
const TOAST = "prospects-save";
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

/** Lo confirmado, con lo que sigue en camino encima. */
function show(queryClient: QueryClient, stored: StoredProspects, except: Save) {
  const shown: StoredProspects = stored.source === "sheet" ? { ...stored, book: waitingOps(queryClient, except).reduce(applyOps, stored.book) } : stored;
  queryClient.setQueryData(queryKeys.admin.prospects, shown);
}

/** Google tarda unos segundos en contestar: el aviso de abajo dice si sigue guardando, si ya está o si falló. */
const isQuick = (input: Save) => "change" in input && !input.wait;

function saveOptions(queryClient: QueryClient): MutationObserverOptions<StoredProspects, Error, Save> {
  const storeExcel = async (bytes: Uint8Array<ArrayBuffer>, base: string | null): Promise<StoredProspects> => {
    const book = await readProspectsBook(bytes);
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
      if ("connect" in input) return storedSheet(await data.admin.connectProspectsSheet({ url: input.connect, ops: stored ? opsOf(stored.book) : [] }));
      if ("disconnect" in input) {
        // El Excel con lo de la hoja se arma antes. Si la hoja no se pudo leer, queda el último Excel del sistema.
        const bytes = stored ? await workbookOf(stored.book) : null;
        await data.admin.disconnectProspectsSheet();
        const before = await data.admin.getProspects();
        const excel = before?.source === "excel" ? before : null;
        if (bytes) return storeExcel(bytes, excel?.version ?? null);
        if (!excel) return storeExcel(await templateBytes(), null);
        const old = fromBase64(excel.content);
        return { source: "excel", version: excel.version, bytes: old, book: await readProspectsBook(old) };
      }
      if ("file" in input) return storeExcel(input.file, stored?.source === "excel" ? stored.version : null);
      const ops = planned.get(input);
      if (ops) return ops.length ? storedSheet(await data.admin.changeProspectsSheet(ops)) : confirmed.get(queryClient)!;
      if (!stored) throw new DataError("conflict", "Todavía no hay prospectos.");
      const changes = input.change(stored.book);
      if (changes.length === 0) return stored;
      if (stored.source === "sheet") return storedSheet(await data.admin.changeProspectsSheet(changes));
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
      toast.error("No se guardó el cambio", { id: TOAST, description: prospectsErrorText(error), duration: 20_000, className: "pointer-events-auto", action: { label: "Reintentar", onClick: retry } });
    },
  };
}

/**
 * Guarda, de uno en uno: unos cambios (`change` los calcula con lo que hay ahora), un archivo entero, o conectar y desconectar
 * la hoja de Google. Con la hoja, un cambio se ve al momento y se guarda detrás; si falla, la lista vuelve a lo último guardado y
 * el aviso deja reintentar. Un Excel se vuelve a leer antes de enviarlo: si no se entiende, no se guarda.
 */
export const useSaveProspects = () => useMutation(saveOptions(useQueryClient()));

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
