import { ConciergeBell, Plus, Search, X } from "@/components/icons";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { RequirePermission } from "@/components/layout/require-permission";
import { PageTitle } from "@/components/shared/page-title";
import { ViewToggle } from "@/components/shared/view-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAgendas } from "@/features/professionals/use-agendas";
import { ServiceCard } from "@/features/services/service-card";
import { ServiceRow } from "@/features/services/service-row";
import { useCurrentBusiness } from "@/hooks/queries/use-account";
import { offersService } from "@/lib/availability";
import { ServiceFormDialog } from "@/features/services/service-form-dialog";
import { useDeleteService, useSaveService, useServices } from "@/hooks/queries/use-services";
import { useViewPreference } from "@/hooks/use-view-preference";
import { getErrorMessage } from "@/lib/data";
import { normalizeSearch } from "@/lib/format";
import type { Service } from "@/types";

export default function ServicesPage() {
  return (
    <RequirePermission permission="services.manage">
      <ServicesPageContent />
    </RequirePermission>
  );
}

function ServicesPageContent() {
  const servicesQuery = useServices();
  const { data: business } = useCurrentBusiness();
  const agendas = useAgendas();
  const saveService = useSaveService();
  const deleteService = useDeleteService();
  const [formState, setFormState] = useState<{ open: boolean; service?: Service }>({ open: false });
  const [deleting, setDeleting] = useState<Service | null>(null);
  const [search, setSearch] = useState("");
  const [view, setView] = useViewPreference("servicios");

  const services = servicesQuery.data ?? [];
  const activeCount = services.filter((s) => s.isActive).length;
  // El buscador, como el de «Clientes» (pedido del dueño, 2026-12-14): por nombre o descripción, sin tildes ni mayúsculas.
  const term = normalizeSearch(search.trim());
  const filtered = term
    ? services.filter((service) => [service.name, service.description].some((value) => normalizeSearch(value).includes(term)))
    : services;
  const openCreate = () => setFormState({ open: true });
  const Item = view === "tarjetas" ? ServiceCard : ServiceRow;

  const toggleActive = async (service: Service) => {
    const { name, description, durationMinutes, price, showPrice, modes, homeVisitFee } = service;
    try {
      await saveService.mutateAsync({
        id: service.id,
        input: {
          name,
          description,
          durationMinutes,
          price,
          showPrice,
          modes,
          homeVisitFee,
          isActive: !service.isActive,
        },
      });
      toast.success(service.isActive ? "Servicio desactivado" : "Servicio activado");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <div className="@container space-y-4 sm:space-y-6">
      <PageTitle title="Servicios" />
      <PageHeader
        title="Servicios"
        description={
          servicesQuery.isSuccess
            ? `${activeCount} activo${activeCount === 1 ? "" : "s"} de ${services.length}`
            : "Lo que ofreces a tus clientes"
        }
        actions={
          <Button size="lg" onClick={openCreate}>
            <Plus /> Nuevo servicio
          </Button>
        }
        mobileActions={
          <Button size="lg" onClick={openCreate}>
            <Plus /> Nuevo
          </Button>
        }
      />

      {servicesQuery.isPending ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-48 rounded-xl" />
          ))}
        </div>
      ) : servicesQuery.isError ? (
        <ErrorState onRetry={() => servicesQuery.refetch()} />
      ) : services.length === 0 ? (
        <EmptyState
          icon={ConciergeBell}
          title="Aún no tienes servicios"
          description="Crea tu primer servicio con su duración y precio para empezar a recibir reservas."
          action={
            <Button onClick={openCreate}>
              <Plus /> Crear servicio
            </Button>
          }
        />
      ) : (
        <>
          <div className="flex gap-2 sm:gap-3">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                aria-label="Buscar servicios por nombre o descripción"
                placeholder="Buscar servicio…"
                className="h-9 bg-background pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <ViewToggle value={view} onChange={setView} />
          </div>
          {filtered.length === 0 ? (
            <EmptyState
              icon={Search}
              title="Sin resultados"
              description="No hay servicios que coincidan con la búsqueda."
              action={
                <Button variant="outline" onClick={() => setSearch("")}>
                  <X /> Limpiar búsqueda
                </Button>
              }
            />
          ) : (
            <ul className={view === "tarjetas" ? "grid grid-cols-1 gap-3 @[38rem]:grid-cols-2 @[62rem]:grid-cols-3" : "divide-y rounded-xl border bg-card"}>
              {filtered.map((service) => (
                <Item
                  key={service.id}
                  service={service}
                  people={business?.multiClientAppointments ? service.peoplePerSession : 1}
                  // Mientras cargan los profesionales no se avisa de nada.
                  offered={agendas.isPending || agendas.all.some((p) => p.isActive && offersService(p, service.id))}
                  onEdit={(s) => setFormState({ open: true, service: s })}
                  onToggleActive={toggleActive}
                  onDelete={setDeleting}
                />
              ))}
            </ul>
          )}
        </>
      )}

      <ServiceFormDialog
        open={formState.open}
        onOpenChange={(open) => setFormState((current) => ({ ...current, open }))}
        service={formState.service}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`¿Eliminar "${deleting?.name}"?`}
        description="Esta acción no se puede deshacer. Si el servicio ya tiene citas, te recomendamos desactivarlo."
        confirmLabel="Eliminar"
        destructive
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await deleteService.mutateAsync(deleting.id);
            toast.success("Servicio eliminado");
          } catch (error) {
            toast.error(getErrorMessage(error));
            throw error;
          }
        }}
      />
    </div>
  );
}
