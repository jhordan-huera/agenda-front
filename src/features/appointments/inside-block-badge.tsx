import { CalendarOff } from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * La cita pendiente o confirmada quedó dentro de un bloqueo (2026-12-15: se bloqueaban días con citas sin
 * aviso): hay que moverla o cancelarla. Con texto y no sólo color, también para el lector de pantalla.
 */
export function InsideBlockBadge({ reason, className }: { reason: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/40",
        className,
      )}
    >
      <CalendarOff className="size-3 shrink-0" aria-hidden />
      <span className="truncate">Dentro del bloqueo «{reason}»</span>
    </span>
  );
}
