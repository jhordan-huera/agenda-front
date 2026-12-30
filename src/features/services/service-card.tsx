import { cn } from "@/lib/utils";
import { ServiceActions, type ServiceItemProps } from "./service-actions";
import { serviceFacts, serviceNotes, servicePrice } from "./service-facts";

/** Un servicio en su tarjeta (spec 083): nombre, precio, cuánto dura y dónde; lo demás, sólo si es distinto de lo normal. Al tocarla, se edita. */
export function ServiceCard({ service, people, offered, ...actions }: ServiceItemProps) {
  const notes = serviceNotes(service, offered);
  return (
    <li className={cn("relative flex flex-col rounded-xl border bg-card p-4 transition-[border-color,box-shadow] duration-150 hover:border-ink/30 hover:shadow-[0_12px_28px_-18px_rgb(29_36_51/0.35)]", !service.isActive && "bg-muted/50")}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 flex-1 leading-snug font-semibold">
          <button
            type="button"
            onClick={() => actions.onEdit(service)}
            className="text-left outline-none wrap-anywhere after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
          >
            {service.name}
          </button>
        </h3>
        <ServiceActions service={service} {...actions} className="relative z-10 -mt-1 -mr-1.5" />
      </div>
      {service.description && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{service.description}</p>}
      <div className="mt-auto flex items-end justify-between gap-3 pt-3">
        <p className="min-w-0 text-sm text-muted-foreground">{serviceFacts(service, people)}</p>
        <p className="shrink-0 text-xl leading-tight font-bold tabular-nums">{servicePrice(service)}</p>
      </div>
      {notes.length > 0 && <p className="mt-2.5 border-t pt-2.5 text-[0.8125rem] text-muted-foreground">{notes.join(". ")}.</p>}
    </li>
  );
}
