import { FileSpreadsheet, Search, UserPlus, Users, X } from "@/components/icons";
import { useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { MoreActions } from "@/components/shared/more-actions";
import { PageHeader } from "@/components/shared/page-header";
import { PageTitle } from "@/components/shared/page-title";
import { ViewToggle } from "@/components/shared/view-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { usePermissions } from "@/features/auth/use-permissions";
import { ClientCards } from "@/features/clients/client-cards";
import { ClientFormDialog } from "@/features/clients/client-form-dialog";
import { countAppointments, getClientSummary, summariesFromActivity } from "@/features/clients/client-summary";
import { CLIENT_ORDERS, sortClients, type ClientOrder } from "@/features/clients/client-order";
import { ClientsList } from "@/features/clients/clients-list";
import { DeleteClientDialog } from "@/features/clients/delete-client-dialog";
import { clientMissingFields } from "@/features/clients/missing-fields";
import { useCurrentBusiness } from "@/hooks/queries/use-account";
import { useClientActivity } from "@/hooks/queries/use-appointments";
import { useClients } from "@/hooks/queries/use-clients";
import { useBusinessNow } from "@/hooks/use-business-now";
import { useStoredChoice } from "@/hooks/use-stored-choice";
import { useViewPreference } from "@/hooks/use-view-preference";
import { normalizeSearch } from "@/lib/format";
import type { Client } from "@/types";

type ClientFilter = "all" | "active" | "inactive" | "upcoming" | "incomplete" | "pending";

const FILTERS: { value: ClientFilter; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "active", label: "Activos" },
  { value: "inactive", label: "Inactivos" },
  { value: "upcoming", label: "Con próxima cita" },
  // Les falta algún dato obligatorio del negocio (spec 012): p. ej. los importados sin cédula o sin email.
  { value: "incomplete", label: "Por completar" },
  // Deben sesiones atendidas sin marcar como pagadas (spec 046): del que más debe al que menos.
  { value: "pending", label: "Con pagos pendientes" },
];

/**
 * Al volver de una importación con «Ver los por completar», la lista se abre con ese filtro; desde la tarjeta
 * «Por cobrar» de Inicio (spec 046), con «Con pagos pendientes».
 */
const initialFilter = (state: unknown): ClientFilter => {
  const filter = (state as { filter?: unknown } | null)?.filter;
  return filter === "incomplete" || filter === "pending" ? filter : "all";
};

const ORDER_VALUES = CLIENT_ORDERS.map(({ value }) => value);

export default function ClientsPage() {
  const { data: business } = useCurrentBusiness();
  const now = useBusinessNow(business?.timezone);
  const clientsQuery = useClients();
  const activity = useClientActivity();
  const [search, setSearch] = useState("");
  const location = useLocation();
  const [filter, setFilter] = useState<ClientFilter>(() => initialFilter(location.state));
  const [formState, setFormState] = useState<{ open: boolean; client?: Client }>({ open: false });
  const [deleting, setDeleting] = useState<Client | null>(null);
  const [view, setView] = useViewPreference("clientes");
  const [order, setOrder] = useStoredChoice<ClientOrder>("agenda360.orden.clientes", ORDER_VALUES, "next");
  const navigate = useNavigate();
  const { can } = usePermissions();

  // Última y próxima cita de cada cliente: las calcula la API (no se descarga el historial).
  const summaries = useMemo(() => summariesFromActivity(activity.data ?? []), [activity.data]);
  // Los de reservas online en la agenda que el negocio aún no gestionó llegan sólo con el nombre
  // (`restricted`): se ven en la cita, pero no son todavía pacientes del profesional.
  const clients = (clientsQuery.data ?? []).filter((client) => !client.restricted);

  const matching = clients.filter((client) => {
    const term = normalizeSearch(search.trim());
    const matchesSearch =
      !term ||
      [client.name, client.documentId, client.email, client.phone].some((value) => normalizeSearch(value).includes(term));
    const matchesFilter =
      filter === "all" ||
      (filter === "active" && client.isActive) ||
      (filter === "inactive" && !client.isActive) ||
      (filter === "upcoming" && Boolean(getClientSummary(summaries, client.id).nextAppointment)) ||
      (filter === "incomplete" && clientMissingFields(client, business).length > 0) ||
      (filter === "pending" && getClientSummary(summaries, client.id).pendingAmount > 0);
    return matchesSearch && matchesFilter;
  });
  // «Con pagos pendientes», siempre del que más debe al que menos.
  const filtered = sortClients(matching, (id) => getClientSummary(summaries, id), filter === "pending" ? "pending" : order);

  const openCreate = () => setFormState({ open: true });
  const listProps = {
    clients: filtered,
    summaries,
    now,
    business,
    onEdit: (client: Client) => setFormState({ open: true, client }),
    onDelete: can("clients.delete") ? setDeleting : undefined,
  };

  return (
    <div className="@container space-y-4 sm:space-y-6">
      <PageTitle title="Clientes" />
      <PageHeader
        title="Clientes"
        description={clientsQuery.isSuccess ? `${clients.length} clientes registrados` : "Tu cartera de clientes"}
        actions={
          <>
            {/* Importar pacientes (spec 012): puesta en marcha, del propietario y los administradores. */}
            {can("clients.import") && (
              <Button asChild size="lg" variant="outline">
                <Link to="/dashboard/clients/importar">
                  <FileSpreadsheet /> Importar pacientes
                </Link>
              </Button>
            )}
            <Button size="lg" onClick={openCreate}>
              <UserPlus /> Nuevo cliente
            </Button>
          </>
        }
        mobileActions={
          <>
            <Button size="lg" onClick={openCreate}>
              <UserPlus /> Nuevo
            </Button>
            {can("clients.import") && (
              <MoreActions actions={[{ label: "Importar pacientes", icon: FileSpreadsheet, onSelect: () => navigate("/dashboard/clients/importar") }]} />
            )}
          </>
        }
      />

      {clientsQuery.isPending ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-60 rounded-xl" />
          ))}
        </div>
      ) : clientsQuery.isError ? (
        <ErrorState onRetry={() => clientsQuery.refetch()} />
      ) : clients.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Aún no tienes clientes"
          description={
            can("clients.import")
              ? "Registra tu primer cliente, importa la lista que ya tienes en Excel o comparte tu página de reservas para que lleguen solos."
              : "Registra tu primer cliente o comparte tu página de reservas para que lleguen solos."
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={openCreate}>
                <UserPlus /> Crear cliente
              </Button>
              {can("clients.import") && (
                <Button asChild variant="outline">
                  <Link to="/dashboard/clients/importar">
                    <FileSpreadsheet /> Importar pacientes
                  </Link>
                </Button>
              )}
            </div>
          }
        />
      ) : (
        <>
          {/* En el celular, el buscador con la vista y debajo los dos selectores; con ancho, todo en una línea. */}
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2 @[48rem]:grid-cols-[minmax(0,1fr)_12rem_12rem_auto] @[48rem]:gap-3">
            <div className="relative col-span-2 @[48rem]:col-span-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                aria-label="Buscar clientes por nombre, cédula, email o teléfono"
                placeholder="Buscar cliente…"
                className="h-9 bg-background pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <ViewToggle value={view} onChange={setView} className="@[48rem]:order-last" />
            <div className="col-span-3 grid grid-cols-1 gap-2 @[20rem]:grid-cols-2 @[48rem]:contents">
              <Select value={filter === "pending" ? "pending" : order} disabled={filter === "pending"} onValueChange={(value) => setOrder(value as ClientOrder)}>
                <SelectTrigger aria-label="Ordenar clientes" className="h-9 w-full min-w-0 bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  {CLIENT_ORDERS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={filter} onValueChange={(value) => setFilter(value as ClientFilter)}>
                <SelectTrigger aria-label="Filtrar clientes" className="h-9 w-full min-w-0 bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  {FILTERS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={Search}
              title={
                filter === "incomplete" && !search.trim()
                  ? "Nadie por completar"
                  : filter === "pending" && !search.trim()
                    ? "Nadie tiene pagos pendientes"
                    : "Sin resultados"
              }
              description={
                filter === "incomplete" && !search.trim()
                  ? "Todos tus clientes tienen los datos obligatorios de tu negocio."
                  : filter === "pending" && !search.trim()
                    ? "Todas las sesiones atendidas están marcadas como pagadas."
                    : "No hay clientes que coincidan con la búsqueda o el filtro."
              }
              action={
                <Button
                  variant="outline"
                  onClick={() => {
                    setSearch("");
                    setFilter("all");
                  }}
                >
                  <X /> Limpiar filtros
                </Button>
              }
            />
          ) : view === "tarjetas" ? (
            <ClientCards {...listProps} />
          ) : (
            <ClientsList {...listProps} />
          )}
        </>
      )}

      <ClientFormDialog
        open={formState.open}
        onOpenChange={(open) => setFormState((current) => ({ ...current, open }))}
        client={formState.client}
      />
      <DeleteClientDialog
        client={deleting}
        appointmentCount={deleting ? countAppointments(getClientSummary(summaries, deleting.id)) : 0}
        onOpenChange={(open) => !open && setDeleting(null)}
      />
    </div>
  );
}
