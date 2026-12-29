import type { ReactNode } from "react";
import { Search } from "@/components/icons";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

export interface FilterOption<T extends string> {
  value: T;
  label: string;
  /** Cuántos quedan con esta opción (con la búsqueda y los demás filtros). */
  count: number;
}

interface FilterSelectProps<T extends string> {
  /** Lo que filtra: «Plan», «Estado»… */
  label: string;
  options: FilterOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** La opción que no filtra nada: con ella, el selector dice qué filtra y no se resalta. */
  none: T;
  className?: string;
}

/**
 * Un filtro de una lista (specs 007 y 081): un selector con cuántos quedan en cada opción, para que todos quepan en una línea junto al
 * buscador. Con algo elegido, se resalta.
 */
export function FilterSelect<T extends string>({ label, options, value, onChange, none, className }: FilterSelectProps<T>) {
  const chosen = options.find((option) => option.value === value);
  const active = value !== none;
  return (
    <Select value={value} onValueChange={(next) => onChange(next as T)}>
      <SelectTrigger aria-label={label} className={cn("min-w-0 bg-background", active && "border-primary bg-accent font-medium text-ink", className)}>
        <SelectValue>{active && chosen ? chosen.label : label}</SelectValue>
      </SelectTrigger>
      <SelectContent position="popper" align="end">
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label} <span className="text-muted-foreground tabular-nums">{option.count}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

interface ListToolbarProps {
  /** Para el lector de pantalla: «Buscar negocios». */
  label: string;
  placeholder: string;
  search: string;
  onSearch: (search: string) => void;
  /** Los selectores y, si hay, cómo ver la lista. */
  children: ReactNode;
}

/** Lo de arriba de una lista (spec 081): el buscador y sus filtros en una línea; en el celular, el buscador arriba y los filtros debajo. */
export function ListToolbar({ label, placeholder, search, onSearch, children }: ListToolbarProps) {
  return (
    <div className="flex flex-wrap gap-2">
      <div className="relative min-w-0 basis-full @[42rem]:flex-1 @[42rem]:basis-0">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input type="search" aria-label={label} placeholder={placeholder} className="h-9 bg-background pl-9 text-ellipsis" value={search} onChange={(event) => onSearch(event.target.value)} />
      </div>
      {children}
    </div>
  );
}

/** El ancho de un selector en ListToolbar: a medias en el celular y fijo donde van en línea. */
export const TOOLBAR_SELECT = "flex-1 basis-[8.5rem] @[42rem]:w-36 @[42rem]:flex-none";

/** El filtro principal de una lista cuando tiene pocas opciones y va solo (los cobros): todas a la vista, en una sola pieza. */
export function FilterTabs<T extends string>({ className, ...filter }: FilterSelectProps<T>) {
  const { label, options, value, onChange } = filter;
  return (
    <>
      <FilterSelect {...filter} className={cn("w-full @[38rem]:hidden", className)} />
      <Tabs value={value} onValueChange={(next) => onChange(next as T)} className={cn("@max-[38rem]:hidden", className)}>
        <TabsList aria-label={label} className="group-data-horizontal/tabs:h-9">
          {options.map((option) => (
            <TabsTrigger key={option.value} value={option.value} className="gap-1.5 px-3">
              {option.label} <span className="font-normal text-muted-foreground tabular-nums">{option.count}</span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </>
  );
}
