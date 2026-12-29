import { useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { CircleAlert, Download, ExternalLink, FileSpreadsheet, MoreHorizontal, Plus, Search, Settings2, Unplug, Upload } from "@/components/icons";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { PageTitle } from "@/components/shared/page-title";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { AddProspectDialog } from "@/features/admin/prospects/add-prospect-dialog";
import { ConnectSheetDialog } from "@/features/admin/prospects/connect-sheet-dialog";
import { DailyProspects } from "@/features/admin/prospects/daily-list";
import { ProspectDialog } from "@/features/admin/prospects/prospect-dialog";
import { ALL, ProspectFilters } from "@/features/admin/prospects/prospect-filters";
import { ProspectList } from "@/features/admin/prospects/prospect-list";
import { ProspectOptionsDialog } from "@/features/admin/prospects/prospect-options-dialog";
import { activePriority, filtersFor, isOfType, isToContact, matches, repeatedNames, typesOf, type Prospect, type ProspectFilter } from "@/features/admin/prospects/prospects";
import { UpdateSheetDialog } from "@/features/admin/prospects/update-sheet-dialog";
import { prospectsBlob, prospectsErrorText, useProspects, useSaveProspects, useWarnWhileSaving, workbookOf } from "@/features/admin/prospects/use-prospects";
import { useUploadProspects } from "@/features/admin/prospects/use-upload-prospects";
import { FunnelPanel, RepliesPanel, WeeksPanel } from "@/features/admin/prospects/prospect-charts";
import { prospectFigures } from "@/features/admin/prospects/prospect-figures";
import { saveFile } from "@/features/data-export/download-data";
import { useCurrentUser } from "@/hooks/queries/use-account";
import { DEFAULT_TIMEZONE } from "@/lib/constants/app";
import { plural } from "@/lib/format";
import { getZonedNow } from "@/lib/time";
import { cn } from "@/lib/utils";

const NO_PRIORITY = "none";

/**
 * /admin → Prospectos: los negocios a quienes ofrecer Agenda360, con su estado y su historial. Viven en un Excel del
 * almacenamiento privado (spec 075) o en una hoja de Google que cambian varias personas, con una pestaña por especialidad
 * (spec 076). Ninguno pasa por la base de datos: ahí sólo está lo que se configura, los estados, las anotaciones, las prioridades y
 * los mensajes (spec 078), y la lista del día (spec 079).
 */
export default function AdminProspectsPage() {
  const prospects = useProspects();
  const save = useSaveProspects();
  useWarnWhileSaving();
  const { data: user } = useCurrentUser();
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState<ProspectFilter>(ALL);
  const [chosenType, setChosenType] = useState(ALL);
  const [chosenPriority, setChosenPriority] = useState(ALL);
  const [adding, setAdding] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [configuring, setConfiguring] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [detail, setDetail] = useState<{ open: boolean; name: string | null }>({ open: false, name: null });

  // El aviso de la mañana abre la lista del día (spec 079).
  const [params, setParams] = useSearchParams();
  const dailyOpen = params.get("lista") === "hoy";
  const setDailyOpen = (open: boolean) => setParams(open ? { lista: "hoy" } : {}, { replace: true });

  const stored = prospects.data ?? null;
  const upload = useUploadProspects(stored);
  const today = getZonedNow(DEFAULT_TIMEZONE).date;
  const book = stored?.book ?? null;
  const all = book?.prospects ?? [];
  const found = book ? all.filter((prospect) => matches(prospect, "all", search, today, book.options)) : [];
  const types = typesOf(all);
  const priorityOptions = [...(book?.options.priorities ?? []).map((name) => ({ value: name, label: name })), { value: NO_PRIORITY, label: "Sin prioridad" }];
  // Sólo los que faltan por contactar tienen prioridad: filtrar por ella no trae a los que ya se contactó.
  const isOfPriority = (prospect: Prospect, value: string) =>
    value === ALL || (book !== null && isToContact(prospect, book.options) && (activePriority(prospect, book.options) ?? NO_PRIORITY) === value);
  const priorities = priorityOptions.filter((option) => all.some((prospect) => isOfPriority(prospect, option.value)));
  // Si el último de una especialidad, una prioridad o un estado pasó a otro, su filtro ya no está: vuelve a «Todos».
  const type = types.some((option) => option.type === chosenType) ? chosenType : ALL;
  const priority = priorities.length > 1 && priorities.some((option) => option.value === chosenPriority) ? chosenPriority : ALL;
  const ofType = (prospect: Prospect, value: string) => isOfType(prospect, value === ALL ? null : value);
  const chosenOnes = found.filter((prospect) => ofType(prospect, type) && isOfPriority(prospect, priority));
  const filters = book ? filtersFor(chosenOnes, today, book.options) : [];
  const filter = filters.some((option) => option.value === chosen) ? chosen : ALL;
  const shown = book ? chosenOnes.filter((prospect) => matches(prospect, filter, search, today, book.options)) : [];
  const clearFilters = () => {
    setSearch("");
    setChosen(ALL);
    setChosenType(ALL);
    setChosenPriority(ALL);
  };
  // La ficha sigue al negocio por su nombre: con lo guardado, muestra lo nuevo.
  const current = all.find((prospect) => prospect.name === detail.name) ?? null;
  const figures = book && prospectFigures(book, today);
  const repeated = book ? repeatedNames(book) : [];

  const startEmpty = async () => {
    try {
      await save.mutateAsync({ blank: true });
    } catch (error) {
      toast.error(prospectsErrorText(error));
    }
  };
  const download = async () => {
    if (!stored) return;
    try {
      saveFile(prospectsBlob(stored.source === "excel" ? stored.bytes : await workbookOf(stored.book)), `Prospectos Agenda360 ${today}.xlsx`);
    } catch (error) {
      toast.error(prospectsErrorText(error));
    }
  };

  return (
    <div className="@container space-y-3 sm:space-y-4">
      <PageTitle title="Prospectos" />
      <PageHeader
        title="Prospectos"
        description={all.length > 0 ? `${plural(all.length, "negocio", "negocios")} en ${stored?.source === "sheet" ? "tu hoja de Google" : "tu Excel"}` : "A quién ofrecer Agenda360."}
        actions={
          stored && (
            <>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="icon" aria-label="Más opciones" disabled={upload.saving}>
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60">
                  <DropdownMenuItem onSelect={() => void download()}>
                    <Download /> Descargar Excel
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={upload.pick}>
                    <Upload /> {stored.source === "sheet" ? "Agregar desde un Excel" : "Subir Excel"}
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setConfiguring(true)}>
                    <Settings2 /> Configurar
                  </DropdownMenuItem>
                  {stored.source === "sheet" && (
                    <DropdownMenuItem variant="destructive" onSelect={() => setDisconnecting(true)}>
                      <Unplug /> Desconectar la hoja
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
              {stored.source === "sheet" ? (
                <Button variant="outline" asChild>
                  <a href={stored.url} target="_blank" rel="noopener noreferrer">
                    <ExternalLink /> Abrir la hoja
                  </a>
                </Button>
              ) : (
                <Button variant="outline" onClick={() => setConnecting(true)}>
                  <FileSpreadsheet /> Conectar Google Sheets
                </Button>
              )}
              <Button onClick={() => setAdding(true)}>
                <Plus /> Agregar negocio
              </Button>
            </>
          )
        }
      />

      {prospects.isPending ? (
        <>
          <div className="grid grid-cols-1 gap-3 sm:gap-4 @[46rem]:grid-cols-[2fr_3fr]">
            <Skeleton className="h-64 rounded-2xl" />
            <Skeleton className="h-64 rounded-xl" />
          </div>
          <Skeleton className="h-80 rounded-xl" />
        </>
      ) : prospects.isError && !stored ? (
        <EmptyState
          icon={FileSpreadsheet}
          title="No se pudieron abrir los prospectos"
          description={prospectsErrorText(prospects.error)}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => prospects.refetch()}>Reintentar</Button>
              <Button variant="outline" onClick={() => setConnecting(true)}>
                Volver a conectar la hoja
              </Button>
              <Button variant="outline" onClick={() => setDisconnecting(true)}>
                Desconectarla
              </Button>
            </div>
          }
        />
      ) : !book || !figures ? (
        <EmptyState
          icon={FileSpreadsheet}
          title="Sube tu Excel de prospectos"
          description="El de Descargas, «Prospectos Agenda360», o empieza con uno vacío que tiene las mismas columnas."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button disabled={upload.saving} onClick={upload.pick}>
                <Upload /> Subir Excel
              </Button>
              <Button variant="outline" disabled={save.isPending} onClick={startEmpty}>
                Empezar con uno vacío
              </Button>
            </div>
          }
        />
      ) : all.length === 0 ? (
        <EmptyState
          icon={FileSpreadsheet}
          title="Todavía no hay negocios"
          description="Agrega el primero, o súbelos desde un Excel."
          action={
            <Button onClick={() => setAdding(true)}>
              <Plus /> Agregar negocio
            </Button>
          }
        />
      ) : (
        <>
          {(prospects.isError || repeated.length > 0) && (
            <p role="status" className="flex items-start gap-2 text-sm text-destructive">
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              {prospects.isError
                ? `Lo que ves puede no ser lo último: ${prospectsErrorText(prospects.error)}`
                : `Está más de una vez en la hoja: ${repeated.slice(0, 3).join(", ")}${repeated.length > 3 ? "…" : ""}. Deja una sola fila de cada uno.`}
            </p>
          )}
          {stored?.source === "sheet" && stored.outdated && (
            <div role="status" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg border bg-muted/50 px-4 py-3 text-sm">
              <p className="min-w-0 flex-1 basis-72">Los estados que cambies aquí funcionan, pero la lista de la celda en tu hoja sigue con los de antes: le falta el código nuevo.</p>
              <Button variant="outline" size="sm" onClick={() => setUpdating(true)}>
                Actualizar la hoja
              </Button>
            </div>
          )}
          <div className={cn("grid grid-cols-1 gap-3 sm:gap-4", book.options.daily && "@[46rem]:grid-cols-[2fr_3fr]")}>
            {book.options.daily && (
              <DailyProspects book={book} daily={book.options.daily} today={today} sender={user?.firstName ?? "el equipo"} open={dailyOpen} onOpenChange={setDailyOpen} />
            )}
            <FunnelPanel figures={figures} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:gap-4 @[46rem]:grid-cols-[3fr_2fr]">
            <WeeksPanel figures={figures} />
            <RepliesPanel figures={figures} />
          </div>
          <ProspectFilters
            search={search}
            onSearch={setSearch}
            types={types.map((option) => ({
              value: option.type,
              label: option.type,
              count: found.filter((prospect) => ofType(prospect, option.type) && isOfPriority(prospect, priority)).length,
            }))}
            type={type}
            onType={setChosenType}
            priorities={priorities.map((option) => ({ ...option, count: found.filter((prospect) => ofType(prospect, type) && isOfPriority(prospect, option.value)).length }))}
            priority={priority}
            onPriority={setChosenPriority}
            statuses={filters}
            status={filter}
            onStatus={setChosen}
          />
          {shown.length ? (
            <ProspectList prospects={shown} options={book.options} today={today} onOpen={(prospect) => setDetail({ open: true, name: prospect.name })} />
          ) : (
            <EmptyState
              icon={Search}
              title="Sin resultados"
              description={filter === "due" ? "No tienes nada pendiente para hoy." : priority !== ALL ? "No queda ninguno por contactar con esa prioridad y esos filtros." : "Ningún negocio coincide con la búsqueda y los filtros."}
              action={
                <Button variant="outline" onClick={clearFilters}>
                  Quitar los filtros
                </Button>
              }
            />
          )}
        </>
      )}

      {upload.element}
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
      <AddProspectDialog open={adding} onOpenChange={setAdding} book={book} types={types.map((option) => option.type)} />
      {book && <ProspectOptionsDialog open={configuring} onOpenChange={setConfiguring} book={book} onOutdated={() => setUpdating(true)} />}
      <UpdateSheetDialog open={updating} onOpenChange={setUpdating} url={stored?.source === "sheet" ? stored.url : null} />
      <ConnectSheetDialog open={connecting} onOpenChange={setConnecting} count={all.length} />
      <ConfirmDialog
        open={disconnecting}
        onOpenChange={setDisconnecting}
        title="¿Desconectar la hoja de Google?"
        description={
          stored
            ? "Lo que tiene ahora queda en el Excel del sistema, y la hoja sigue en tu cuenta sin cambios. Lo que cambien ahí después ya no se verá aquí."
            : "La hoja sigue en tu cuenta sin cambios. Aquí vuelve el último Excel del sistema, sin lo que se cambió en la hoja."
        }
        confirmLabel="Desconectar"
        destructive
        onConfirm={async () => {
          try {
            await save.mutateAsync({ disconnect: true });
            toast.success("Hoja desconectada");
          } catch (error) {
            toast.error(prospectsErrorText(error));
            throw error;
          }
        }}
      />
    </div>
  );
}
