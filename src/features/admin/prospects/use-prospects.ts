import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { readSpreadsheet } from "@/features/clients/import/read-spreadsheet";
import { queryKeys } from "@/hooks/queries/query-keys";
import { data, DataError } from "@/lib/data";
import { readBook, type ProspectsBook } from "./prospects";
import templateUrl from "./plantilla-prospectos.xlsx?url";
import type { CellChange } from "./workbook";

/** El Excel como está en el sistema: sus bytes, lo que dice y la versión de la que se parte al guardar. */
export interface StoredProspects {
  version: string;
  bytes: Uint8Array<ArrayBuffer>;
  book: ProspectsBook;
}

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

/** Los prospectos (spec 075). Un Excel que ya no se entiende llega como error, con lo que hay que corregir. */
export const useProspects = () =>
  useQuery({
    queryKey: queryKeys.admin.prospects,
    queryFn: async (): Promise<StoredProspects | null> => {
      const file = await data.admin.getProspects();
      if (!file) return null;
      const bytes = fromBase64(file.content);
      return { version: file.version, bytes, book: await readProspectsBook(bytes) };
    },
  });

/**
 * Guarda: unas celdas (`change` las calcula con el libro de ahora) o un archivo entero. El libro nuevo se vuelve a leer antes
 * de enviarlo: si no se entiende, no se guarda. Si alguien guardó antes, se recarga la lista.
 */
export function useSaveProspects() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { change: (book: ProspectsBook) => CellChange[] } | { file: Uint8Array<ArrayBuffer> }) => {
      const stored = queryClient.getQueryData<StoredProspects | null>(queryKeys.admin.prospects) ?? null;
      let bytes: Uint8Array<ArrayBuffer>;
      if ("file" in input) bytes = input.file;
      else {
        if (!stored) throw new DataError("conflict", "Todavía no hay un Excel de prospectos.");
        const changes = input.change(stored.book);
        if (changes.length === 0) return stored;
        const { patchWorkbook } = await import("./workbook");
        bytes = patchWorkbook(stored.bytes, changes);
      }
      const book = await readProspectsBook(bytes);
      const { version } = await data.admin.saveProspects({ base: stored?.version ?? null, content: toBase64(bytes) });
      return { version, bytes, book };
    },
    // De uno en uno: el segundo parte de lo que dejó el primero.
    scope: { id: "prospects" },
    onSuccess: (stored) => queryClient.setQueryData(queryKeys.admin.prospects, stored),
    onError: (error) => {
      if (error instanceof DataError && error.code === "conflict") void queryClient.invalidateQueries({ queryKey: queryKeys.admin.prospects });
    },
  });
}

/** El mensaje de un error de aquí: los del Excel ya dicen qué corregir. */
export const prospectsErrorText = (error: unknown) => (error instanceof Error && error.message ? error.message : "No se pudo guardar. Inténtalo de nuevo.");
