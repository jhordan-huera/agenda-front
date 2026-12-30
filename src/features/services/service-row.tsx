import { cn } from "@/lib/utils";
import { ServiceActions, type ServiceItemProps } from "./service-actions";
import { serviceFacts, serviceNotes, servicePrice } from "./service-facts";

/** Un servicio en una fila de la lista (spec 083): lo mismo que su tarjeta, sin la descripción. */
export function ServiceRow({ service, people, offered, ...actions }: ServiceItemProps) {
  const notes = serviceNotes(service, offered);
  return (
    <li className={cn("relative flex items-center gap-3 px-3 py-2.5 hover:bg-muted/50 sm:px-4", !service.isActive && "bg-muted/40")}>
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => actions.onEdit(service)}
          className="text-left text-sm leading-snug font-semibold outline-none wrap-anywhere after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
        >
          {service.name}
        </button>
        <p className="text-[0.8125rem] text-muted-foreground">{[serviceFacts(service, people), ...notes].join(". ")}</p>
      </div>
      <p className="shrink-0 font-bold tabular-nums">{servicePrice(service)}</p>
      <ServiceActions service={service} {...actions} className="relative z-10 -mr-1.5" />
    </li>
  );
}
