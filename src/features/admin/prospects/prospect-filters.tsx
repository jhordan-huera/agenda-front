import { Search } from "@/components/icons";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FilterChips, type FilterOption } from "@/features/admin/filter-chips";
import { cn } from "@/lib/utils";

/** Lo que no filtra nada, en los tres. */
export const ALL = "all";

interface ProspectFiltersProps {
  search: string;
  onSearch: (search: string) => void;
  /** Sin la opción «todas»: la pone el selector. Con menos de dos, no se muestra. */
  types: FilterOption<string>[];
  type: string;
  onType: (type: string) => void;
  priorities: FilterOption<string>[];
  priority: string;
  onPriority: (priority: string) => void;
  /** Con «Todos» y «Para hoy» incluidos. */
  statuses: FilterOption<string>[];
  status: string;
  onStatus: (status: string) => void;
}

/**
 * Los filtros de los prospectos en dos líneas: buscar, especialidad y prioridad; debajo, el estado, que es lo que más se cambia. En
 * el celular el estado también es un selector.
 */
export function ProspectFilters({ search, onSearch, types, type, onType, priorities, priority, onPriority, statuses, status, onStatus }: ProspectFiltersProps) {
  return (
    <div className="@container">
      <div className="flex flex-wrap gap-2">
        <div className="relative basis-full @2xl:flex-1 @2xl:basis-0">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            aria-label="Buscar prospectos"
            placeholder="Nombre, celular o zona…"
            className="h-9 bg-background pl-9"
            value={search}
            onChange={(event) => onSearch(event.target.value)}
          />
        </div>
        <FilterSelect label="Estado" options={statuses} value={status} onChange={onStatus} className="basis-full @2xl:hidden" />
        {types.length > 1 && <FilterSelect label="Especialidad" all="Todas las especialidades" options={types} value={type} onChange={onType} className="flex-1 basis-0 @2xl:w-56 @2xl:flex-none" />}
        {priorities.length > 1 && <FilterSelect label="Prioridad" all="Todas las prioridades" options={priorities} value={priority} onChange={onPriority} className="flex-1 basis-0 @2xl:w-44 @2xl:flex-none" />}
      </div>
      <div className="mt-3 hidden @2xl:block">
        <FilterChips label="Estado" options={statuses} value={status} onChange={onStatus} />
      </div>
    </div>
  );
}

interface FilterSelectProps {
  label: string;
  /** La opción que quita el filtro; con ella, el selector sin elegir muestra su nombre. */
  all?: string;
  options: FilterOption<string>[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

function FilterSelect({ label, all, options, value, onChange, className }: FilterSelectProps) {
  const chosen = options.find((option) => option.value === value);
  const active = value !== ALL;
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className={cn("min-w-0 bg-background", active && "border-primary bg-accent font-medium text-ink", className)}>
        <SelectValue>{chosen ? (all ? chosen.label : `${chosen.label} (${chosen.count})`) : label}</SelectValue>
      </SelectTrigger>
      <SelectContent position="popper">
        {all && <SelectItem value={ALL}>{all}</SelectItem>}
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label} <span className="text-muted-foreground tabular-nums">{option.count}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
