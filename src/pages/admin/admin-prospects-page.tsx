import { useState } from "react";
import { toast } from "sonner";
import { Download, FileSpreadsheet, Plus, Search } from "@/components/icons";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { PageTitle } from "@/components/shared/page-title";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { FilterChips } from "@/features/admin/filter-chips";
import { AddProspectDialog } from "@/features/admin/prospects/add-prospect-dialog";
import { ProspectDialog } from "@/features/admin/prospects/prospect-dialog";
import { ProspectList } from "@/features/admin/prospects/prospect-list";
import { filtersFor, matches, sortProspects, type ProspectFilter } from "@/features/admin/prospects/prospects";
import { UploadProspects } from "@/features/admin/prospects/upload-prospects";
import { prospectsBlob, prospectsErrorText, templateBytes, useProspects, useSaveProspects } from "@/features/admin/prospects/use-prospects";
import { saveFile } from "@/features/data-export/download-data";
import { useCurrentUser } from "@/hooks/queries/use-account";
import { DEFAULT_TIMEZONE } from "@/lib/constants/app";
import { getZonedNow } from "@/lib/time";

/**
 * /admin → Prospectos (spec 075): los negocios a quienes ofrecer Agenda360, con su estado y su historial. Todo vive en un
 * Excel del almacenamiento privado, que se puede descargar, cambiar y volver a subir; no hay ninguna tabla.
 */
export default function AdminProspectsPage() {
  const prospects = useProspects();
  const save = useSaveProspects();
  const { data: user } = useCurrentUser();
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState<ProspectFilter>("all");
  const [adding, setAdding] = useState(false);
  const [detail, setDetail] = useState<{ open: boolean; name: string | null }>({ open: false, name: null });

  const today = getZonedNow(DEFAULT_TIMEZONE).date;
  const book = prospects.data?.book ?? null;
  const all = book?.prospects ?? [];
  const filters = filtersFor(
    all.filter((prospect) => matches(prospect, "all", search, today)),
    today,
  );
  // Si el último de un estado pasó a otro, su filtro ya no está: vuelve a «Todos».
  const filter = filters.some((option) => option.value === chosen) ? chosen : "all";
  const shown = sortProspects(all.filter((prospect) => matches(prospect, filter, search, today)));
  // La ficha sigue al negocio por su nombre: con el Excel guardado, muestra lo nuevo.
  const current = all.find((prospect) => prospect.name === detail.name) ?? null;

  const startEmpty = async () => {
    try {
      await save.mutateAsync({ file: await templateBytes() });
    } catch (error) {
      toast.error(prospectsErrorText(error));
    }
  };

  return (
    <div className="space-y-6">
      <PageTitle title="Prospectos" />
      <PageHeader
        title="Prospectos"
        description="A quién ofrecer Agenda360. Se guarda en un Excel."
        actions={
          prospects.data && (
            <>
              <Button variant="outline" onClick={() => saveFile(prospectsBlob(prospects.data!.bytes), `Prospectos Agenda360 ${today}.xlsx`)}>
                <Download /> Descargar Excel
              </Button>
              <UploadProspects variant="outline" current={book} />
              <Button onClick={() => setAdding(true)}>
                <Plus /> Agregar negocio
              </Button>
            </>
          )
        }
      />

      {prospects.isPending ? (
        <Skeleton className="h-80 rounded-xl" />
      ) : prospects.isError ? (
        <EmptyState
          icon={FileSpreadsheet}
          title="No se pudieron abrir los prospectos"
          description={prospectsErrorText(prospects.error)}
          action={<Button onClick={() => prospects.refetch()}>Reintentar</Button>}
        />
      ) : !book ? (
        <EmptyState
          icon={FileSpreadsheet}
          title="Sube tu Excel de prospectos"
          description="El de Descargas, «Prospectos Agenda360», o empieza con uno vacío que tiene las mismas columnas."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <UploadProspects current={null} />
              <Button variant="outline" disabled={save.isPending} onClick={startEmpty}>
                Empezar con uno vacío
              </Button>
            </div>
          }
        />
      ) : all.length === 0 ? (
        <EmptyState
          icon={FileSpreadsheet}
          title="El Excel todavía no tiene negocios"
          description="Agrega el primero aquí, o llénalo en Excel y súbelo."
          action={
            <Button onClick={() => setAdding(true)}>
              <Plus /> Agregar negocio
            </Button>
          }
        />
      ) : (
        <>
          <div className="space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                type="search"
                aria-label="Buscar prospectos"
                placeholder="Buscar por nombre, zona o tipo…"
                className="h-9 bg-background pl-9"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <FilterChips label="Estado" value={filter} onChange={setChosen} options={filters} />
          </div>
          {shown.length ? (
            <ProspectList prospects={shown} today={today} onOpen={(prospect) => setDetail({ open: true, name: prospect.name })} />
          ) : (
            <EmptyState icon={Search} title="Sin resultados" description={filter === "due" ? "No tienes nada pendiente para hoy." : "Ningún negocio coincide con la búsqueda."} />
          )}
        </>
      )}

      {book && (
        <ProspectDialog
          book={book}
          prospect={current}
          open={detail.open}
          onOpenChange={(open) => setDetail((before) => ({ ...before, open }))}
          today={today}
          sender={user?.firstName ?? "el equipo"}
        />
      )}
      <AddProspectDialog open={adding} onOpenChange={setAdding} types={[...new Set(all.map((prospect) => prospect.type).filter(Boolean))]} />
    </div>
  );
}
