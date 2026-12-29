import { ArrowRight } from "@/components/icons";
import { Link } from "react-router";

/** El enlace a la lista de prospectos de hoy; `count`, cuando ya se sabe cuántos faltan. */
export function ProspectsLink({ count }: { count?: number }) {
  return (
    <Link
      to="/admin/prospects?lista=hoy"
      className="group flex items-center justify-between gap-3 rounded-lg bg-accent px-3 py-2.5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <span className="min-w-0 truncate">
        {count === undefined ? "Prospectos de hoy" : count === 0 ? "Prospectos de hoy: al día" : <><span className="font-bold tabular-nums">{count}</span> {count === 1 ? "prospecto" : "prospectos"} hoy</>}
      </span>
      <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-ink">
        Ver lista <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
      </span>
    </Link>
  );
}
