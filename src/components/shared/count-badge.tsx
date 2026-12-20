import { cn } from "@/lib/utils";

/**
 * El globito rojo con un número: los avisos sin leer de la campana (spec 014) y lo pendiente de cada página del
 * menú de /admin (spec 067). «9+» con más de 9; con 0 no se muestra. Es sólo para la vista: quien lo usa dice el
 * número al lector de pantalla.
 */
export function CountBadge({ count, className }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    // La cifra, blanca sobre el rojo en el claro; en el oscuro el rojo se aclara y va oscura (spec 019).
    <span
      aria-hidden
      className={cn(
        "flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-destructive px-1 text-[0.6875rem] leading-none font-semibold text-white tabular-nums dark:text-background",
        className,
      )}
    >
      {count > 9 ? "9+" : count}
    </span>
  );
}
