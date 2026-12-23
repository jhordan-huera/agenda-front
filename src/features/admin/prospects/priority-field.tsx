import { FormField } from "@/components/shared/form-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PRIORITIES, PRIORITY_LABELS, type Priority } from "./priority";

const NONE = "none";

/** Elegir la prioridad: en la ficha y al agregar un negocio. */
export function PriorityField({ value, onChange }: { value: Priority | null; onChange: (value: Priority | null) => void }) {
  return (
    <FormField label="Prioridad">
      {(field) => (
        <Select value={value ?? NONE} onValueChange={(next) => onChange(next === NONE ? null : (next as Priority))}>
          <SelectTrigger {...field} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PRIORITIES.map((priority) => (
              <SelectItem key={priority} value={priority}>
                {PRIORITY_LABELS[priority]}
              </SelectItem>
            ))}
            <SelectItem value={NONE}>Sin prioridad</SelectItem>
          </SelectContent>
        </Select>
      )}
    </FormField>
  );
}
