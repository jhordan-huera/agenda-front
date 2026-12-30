import { useState } from "react";
import { LayoutGrid, List, ListFilter } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { ProfessionalSelect } from "@/features/professionals/professional-select";
import { plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Professional } from "@/types";
import type { DayMode } from "./day-mode";
import { StatusLegend } from "./status-legend";

const MODES = [
  { value: "tarjetas", label: "Tarjetas", icon: LayoutGrid },
  { value: "horas", label: "Por horas", icon: List },
] as const;

interface CalendarFiltersProps {
  /** Con varias agendas, las que se pueden elegir. */
  professionals: Professional[] | null;
  agenda: string;
  allValue: string;
  onAgenda: (agenda: string) => void;
  showCancelled: boolean;
  onShowCancelled: (show: boolean) => void;
  /** null: el negocio no pide el comprobante. */
  onlyMissingReceipt: boolean | null;
  onOnlyMissingReceipt: (only: boolean) => void;
  dayMode: DayMode;
  onDayMode: (mode: DayMode) => void;
}

/** Los filtros de la Agenda en el celular (spec 083), en un botón que dice cuántos hay puestos. En el computador van a la vista. */
export function CalendarFilters({ professionals, agenda, allValue, onAgenda, showCancelled, onShowCancelled, onlyMissingReceipt, onOnlyMissingReceipt, dayMode, onDayMode }: CalendarFiltersProps) {
  const [open, setOpen] = useState(false);
  const active = Number(professionals !== null && agenda !== allValue) + Number(!showCancelled) + Number(onlyMissingReceipt === true);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button size="icon" variant="outline" className="relative" aria-label={active ? `Filtros, ${plural(active, "puesto", "puestos")}` : "Filtros"}>
          <ListFilter />
          {active > 0 && (
            <span aria-hidden className="absolute -top-1.5 -right-1.5 flex size-4.5 items-center justify-center rounded-full bg-primary text-[0.625rem] font-bold text-primary-foreground ring-2 ring-background">
              {active}
            </span>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" className="max-h-[92dvh] gap-0 overflow-y-auto rounded-t-2xl p-0">
        <SheetHeader className="border-b pr-12">
          <SheetTitle className="text-base font-semibold">Filtros</SheetTitle>
          <SheetDescription>Qué citas ver y cómo.</SheetDescription>
        </SheetHeader>
        <div className="space-y-5 px-4 py-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
          {professionals && (
            <div className="grid gap-2">
              <p className="text-sm font-medium">Profesional</p>
              <ProfessionalSelect aria-label="Profesional" professionals={professionals} value={agenda} onValueChange={onAgenda} allLabel="Todos los profesionales" />
            </div>
          )}
          <div className="grid gap-2">
            <p className="text-sm font-medium">Ver el día</p>
            <div role="radiogroup" aria-label="Cómo ver el día" className="grid grid-cols-2 gap-1 rounded-lg border bg-background p-0.5">
              {MODES.map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={dayMode === value}
                  onClick={() => onDayMode(value)}
                  className={cn(
                    "inline-flex h-9 items-center justify-center gap-1.5 rounded-md text-sm font-medium text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    dayMode === value && "bg-accent text-ink",
                  )}
                >
                  <Icon className="size-4" aria-hidden /> {label}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Por horas puedes mover las citas arrastrándolas{professionals && agenda === allValue ? ". Elige antes un profesional" : ""}.
            </p>
          </div>
          <div className="divide-y border-y">
            <label className="flex items-center justify-between gap-4 py-3 text-sm">
              Mostrar canceladas
              <Switch checked={showCancelled} onCheckedChange={onShowCancelled} />
            </label>
            {onlyMissingReceipt !== null && (
              <label className="flex items-center justify-between gap-4 py-3 text-sm">
                Sólo sin comprobante
                <Switch checked={onlyMissingReceipt} onCheckedChange={onOnlyMissingReceipt} />
              </label>
            )}
          </div>
          <StatusLegend />
          <Button size="lg" className="w-full" onClick={() => setOpen(false)}>
            Ver la agenda
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
