import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Una tarjeta del Resumen (spec 080): el título, algo a la derecha y el contenido, que llena el alto de su fila. */
export function Panel({ id, title, aside, children, className }: { id: string; title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn("panel-rise flex min-w-0 scroll-mt-24 flex-col rounded-xl bg-card px-4 py-4 text-sm ring-1 ring-foreground/10 sm:px-5", className)}>
      <div className="flex min-h-6 items-center justify-between gap-3">
        <h2 id={`${id}-title`} className="min-w-0 text-base leading-snug font-bold">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export const PANEL_LINK =
  "inline-flex shrink-0 items-center gap-1 rounded-sm text-xs font-semibold whitespace-nowrap text-ink outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50";
