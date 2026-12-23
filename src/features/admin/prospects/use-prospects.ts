import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { readSpreadsheet } from "@/features/clients/import/read-spreadsheet";
import { queryKeys } from "@/hooks/queries/query-keys";
import { data, DataError } from "@/lib/data";
import type { ProspectOp, ProspectsSheet } from "@/types";
import { excelCells, opsOf, readBook, readSheet, type ProspectsBook } from "./prospects";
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
export const useProspects = () =>
  useQuery({
    queryKey: queryKeys.admin.prospects,
    queryFn: async (): Promise<StoredProspects | null> => {
      const found = await data.admin.getProspects();
      if (!found) return null;
      if (found.source === "sheet") return storedSheet(found);
      const bytes = fromBase64(found.content);
      return { source: "excel", version: found.version, bytes, book: await readProspectsBook(bytes) };
    },
    refetchInterval: (query) => (query.state.data?.source === "sheet" ? SHEET_REFRESH_MS : false),
  });

type Save =
  | { change: (book: ProspectsBook) => ProspectOp[] }
  /** Un Excel entero en lugar del que hay. */
  | { file: Uint8Array<ArrayBuffer> }
  | { connect: string }
  | { disconnect: true };

/**
 * Guarda, de uno en uno: unos cambios (`change` los calcula con lo que hay ahora), un archivo entero, o conectar y desconectar
 * la hoja de Google. Un Excel se vuelve a leer antes de enviarlo: si no se entiende, no se guarda. Si alguien guardó antes, se
 * recarga la lista.
 */
export function useSaveProspects() {
  const queryClient = useQueryClient();
  const storeExcel = async (bytes: Uint8Array<ArrayBuffer>, base: string | null): Promise<StoredProspects> => {
    const book = await readProspectsBook(bytes);
    const { version } = await data.admin.saveProspects({ base, content: toBase64(bytes) });
    return { source: "excel", version, bytes, book };
  };
  return useMutation({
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
      if (!stored) throw new DataError("conflict", "Todavía no hay prospectos.");
      const ops = input.change(stored.book);
      if (ops.length === 0) return stored;
      if (stored.source === "sheet") return storedSheet(await data.admin.changeProspectsSheet(ops));
      const { patchWorkbook } = await import("./workbook");
      return storeExcel(patchWorkbook(stored.bytes, excelCells(stored.book, ops)), stored.version);
    },
    // El segundo parte de lo que dejó el primero.
    scope: { id: "prospects" },
    onSuccess: (stored) => queryClient.setQueryData(queryKeys.admin.prospects, stored),
    onError: (error) => {
      if (error instanceof DataError && error.code === "conflict") void queryClient.invalidateQueries({ queryKey: queryKeys.admin.prospects });
    },
  });
}

/** El mensaje de un error de aquí: los del Excel y los de la hoja ya dicen qué corregir. */
export const prospectsErrorText = (error: unknown) => (error instanceof Error && error.message ? error.message : "No se pudo guardar. Inténtalo de nuevo.");
