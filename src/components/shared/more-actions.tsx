import { MoreHorizontal, type AppIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { plural } from "@/lib/format";

export interface MoreAction {
  label: string;
  icon: AppIcon;
  onSelect: () => void;
  /** Cuántos esperan ahí (p. ej. las citas por cerrar). */
  count?: number;
}

/** «Más acciones» al lado del título en el celular (spec 083): lo que en el computador son botones. Con algo esperando, lleva un punto. */
export function MoreActions({ actions }: { actions: MoreAction[] }) {
  if (actions.length === 0) return null;
  const waiting = actions.reduce((sum, { count = 0 }) => sum + count, 0);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="icon-lg" variant="outline" className="relative" aria-label={waiting ? `Más acciones, ${plural(waiting, "pendiente", "pendientes")}` : "Más acciones"}>
          <MoreHorizontal />
          {waiting > 0 && <span aria-hidden className="absolute -top-1 -right-1 size-3 rounded-full bg-destructive ring-2 ring-background" />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        {actions.map(({ label, icon: Icon, onSelect, count }) => (
          <DropdownMenuItem key={label} onSelect={onSelect} className="py-2.5">
            <Icon /> <span className="flex-1">{label}</span>
            {Boolean(count) && <span className="rounded-full bg-accent px-2 text-xs font-bold text-ink tabular-nums">{count}</span>}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
