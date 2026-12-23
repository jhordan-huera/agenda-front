import { useState, type FormEvent } from "react";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PriorityField } from "./priority-field";
import { addProspect, type NewProspect, type ProspectsBook } from "./prospects";
import { prospectsErrorText, useSaveProspects } from "./use-prospects";

const EMPTY: NewProspect = { name: "", type: "", zone: "", phone: "", website: "", priority: null, notes: "" };

/** Un negocio nuevo (spec 075). `types`: las especialidades que ya se usan; en la hoja de Google, una nueva abre su pestaña. */
export function AddProspectDialog({ open, onOpenChange, book, types }: { open: boolean; onOpenChange: (open: boolean) => void; book: ProspectsBook | null; types: string[] }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">{open && <AddProspectForm book={book} types={types} onDone={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  );
}

function AddProspectForm({ book, types, onDone }: { book: ProspectsBook | null; types: string[]; onDone: () => void }) {
  const save = useSaveProspects();
  const [values, setValues] = useState(EMPTY);
  const [error, setError] = useState<string>();
  const field = (key: Exclude<keyof NewProspect, "priority">) => ({
    value: values[key],
    onChange: (event: { target: { value: string } }) => {
      setValues((current) => ({ ...current, [key]: event.target.value }));
      if (key === "name") setError(undefined);
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!values.name.trim()) return setError("Escribe el nombre del negocio");
    try {
      if (book) addProspect(book, values);
    } catch (failure) {
      return setError(prospectsErrorText(failure));
    }
    save.mutate({ change: (now) => addProspect(now, values) });
    onDone();
  };

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <DialogHeader>
        <DialogTitle>Agregar negocio</DialogTitle>
        <DialogDescription>{book ? `Queda «${book.options.initialStatus}» en tu lista.` : "Queda en tu lista."}</DialogDescription>
      </DialogHeader>
      <FormField label="Negocio" error={error}>
        {(control) => <Input {...control} autoFocus maxLength={120} {...field("name")} />}
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Especialidad" optional>
          {(control) => <Input {...control} list="tipos-de-negocio" maxLength={60} placeholder="Odontología" {...field("type")} />}
        </FormField>
        <FormField label="Celular" optional>
          {(control) => <Input {...control} type="tel" maxLength={30} placeholder="099 123 4567" {...field("phone")} />}
        </FormField>
      </div>
      <datalist id="tipos-de-negocio">
        {types.map((type) => (
          <option key={type} value={type} />
        ))}
      </datalist>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Zona" optional>
          {(control) => <Input {...control} maxLength={120} {...field("zone")} />}
        </FormField>
        <PriorityField priorities={book?.options.priorities ?? []} value={values.priority} onChange={(priority) => setValues((current) => ({ ...current, priority }))} />
      </div>
      <FormField label="Página" optional>
        {(control) => <Input {...control} type="url" maxLength={300} placeholder="https://" {...field("website")} />}
      </FormField>
      <FormField label="Notas" optional>
        {(control) => <Textarea {...control} rows={2} maxLength={1000} {...field("notes")} />}
      </FormField>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit">Agregar</Button>
      </DialogFooter>
    </form>
  );
}
