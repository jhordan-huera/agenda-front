import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { addProspect, type NewProspect } from "./prospects";
import { prospectsErrorText, useSaveProspects } from "./use-prospects";

const EMPTY: NewProspect = { name: "", type: "", zone: "", phone: "", website: "", notes: "" };

/** Un negocio nuevo: una fila más en el Excel (spec 075). `types`: los que ya se usan, para no escribirlos distinto. */
export function AddProspectDialog({ open, onOpenChange, types }: { open: boolean; onOpenChange: (open: boolean) => void; types: string[] }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">{open && <AddProspectForm types={types} onDone={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  );
}

function AddProspectForm({ types, onDone }: { types: string[]; onDone: () => void }) {
  const save = useSaveProspects();
  const [values, setValues] = useState(EMPTY);
  const [error, setError] = useState<string>();
  const field = (key: keyof NewProspect) => ({
    value: values[key],
    onChange: (event: { target: { value: string } }) => {
      setValues((current) => ({ ...current, [key]: event.target.value }));
      if (key === "name") setError(undefined);
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!values.name.trim()) return setError("Escribe el nombre del negocio");
    save.mutate(
      { change: (book) => addProspect(book, values) },
      {
        onSuccess: () => {
          toast.success("Agregado al Excel");
          onDone();
        },
        onError: (failure) => setError(prospectsErrorText(failure)),
      },
    );
  };

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <DialogHeader>
        <DialogTitle>Agregar negocio</DialogTitle>
        <DialogDescription>Queda «Por contactar», en una fila nueva del Excel.</DialogDescription>
      </DialogHeader>
      <FormField label="Negocio" error={error}>
        {(control) => <Input {...control} autoFocus maxLength={120} {...field("name")} />}
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Tipo" optional>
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
      <FormField label="Zona" optional>
        {(control) => <Input {...control} maxLength={120} {...field("zone")} />}
      </FormField>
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
        <SubmitButton loading={save.isPending} loadingText="Guardando…">
          Agregar
        </SubmitButton>
      </DialogFooter>
    </form>
  );
}
