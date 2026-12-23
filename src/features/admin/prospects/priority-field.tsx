import { FormField } from "@/components/shared/form-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const NONE = "none";

/** Elegir la prioridad: en la ficha y al agregar un negocio. `priorities`: las configuradas (spec 078). */
export function PriorityField({ priorities, value, onChange }: { priorities: string[]; value: string | null; onChange: (value: string | null) => void }) {
  return (
    <FormField label="Prioridad">
      {(field) => (
        <Select value={value ?? NONE} onValueChange={(next) => onChange(next === NONE ? null : next)}>
          <SelectTrigger {...field} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {priorities.map((priority) => (
              <SelectItem key={priority} value={priority}>
                {priority}
              </SelectItem>
            ))}
            <SelectItem value={NONE}>Sin prioridad</SelectItem>
          </SelectContent>
        </Select>
      )}
    </FormField>
  );
}
