import { FilterSelect, ListToolbar, TOOLBAR_SELECT, type FilterOption } from "@/features/admin/filter-select";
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

/** Los filtros de los prospectos: buscar, estado, especialidad y prioridad, en una línea donde cabe. */
export function ProspectFilters({ search, onSearch, types, type, onType, priorities, priority, onPriority, statuses, status, onStatus }: ProspectFiltersProps) {
  const withAll = (label: string, options: FilterOption<string>[]) => [{ value: ALL, label, count: options.reduce((sum, { count }) => sum + count, 0) }, ...options];
  return (
    <ListToolbar label="Buscar prospectos" placeholder="Nombre, celular o zona…" search={search} onSearch={onSearch}>
      <FilterSelect
        label="Estado"
        none={ALL}
        options={statuses.map((option) => (option.value === ALL ? { ...option, label: "Todos los estados" } : option))}
        value={status}
        onChange={onStatus}
        className={cn(TOOLBAR_SELECT, "@max-[42rem]:basis-full")}
      />
      {types.length > 1 && <FilterSelect label="Especialidad" none={ALL} options={withAll("Todas las especialidades", types)} value={type} onChange={onType} className={cn(TOOLBAR_SELECT, "@[42rem]:w-40")} />}
      {priorities.length > 1 && <FilterSelect label="Prioridad" none={ALL} options={withAll("Todas las prioridades", priorities)} value={priority} onChange={onPriority} className={TOOLBAR_SELECT} />}
    </ListToolbar>
  );
}
