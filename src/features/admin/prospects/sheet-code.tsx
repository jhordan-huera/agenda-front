import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Check, Copy } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { data } from "@/lib/data";
import { prospectsErrorText } from "./use-prospects";

/** Un paso numerado: al conectar la hoja de Google (spec 076) y al actualizar su código (spec 078). */
export function Step({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-3">
      <span aria-hidden className="flex size-7 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">
        {number}
      </span>
      <div className="space-y-2 pt-0.5 text-sm">
        <p className="font-medium">{title}</p>
        {children}
      </div>
    </li>
  );
}

/** Copiar el código que se pega en la hoja. `update`: el de la hoja ya conectada, para pegarlo encima del anterior. */
export function CopySheetCode({ update = false }: { update?: boolean }) {
  // Se pide al abrir: el botón lo copia al momento (hay navegadores que no dejan copiar después de esperar).
  const code = useQuery({ queryKey: ["admin", "prospects-sheet-code", update], queryFn: () => data.admin.getProspectsSheetCode(update), gcTime: 0, staleTime: Infinity, retry: false });
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code.data!.code);
      setCopied(true);
      toast.success("Código copiado");
    } catch {
      toast.error("No se pudo copiar. Inténtalo desde Chrome o Safari.");
    }
  };
  return (
    <>
      <Button type="button" variant="outline" size="sm" disabled={!code.data} onClick={copy}>
        {copied ? <Check /> : <Copy />} {copied ? "Copiado" : "Copiar el código"}
      </Button>
      {code.isError && <p className="text-destructive">{prospectsErrorText(code.error)}</p>}
    </>
  );
}
