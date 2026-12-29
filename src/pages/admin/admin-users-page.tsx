import { Download, Search, X } from "@/components/icons";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { PageTitle } from "@/components/shared/page-title";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { FigureRowSkeleton } from "@/features/admin/figure-card";
import { FilterChips } from "@/features/admin/filter-chips";
import { useSetPasswordDialog } from "@/features/admin/use-set-password-dialog";
import { useViewPreference } from "@/features/admin/use-view-preference";
import { UserCard } from "@/features/admin/user-card";
import { UserDetailDialog } from "@/features/admin/user-detail-dialog";
import { AccountsCharts } from "@/features/admin/users/accounts-charts";
import { AccountsFigures } from "@/features/admin/users/accounts-figures";
import { UsersTable } from "@/features/admin/users-table";
import { ViewToggle } from "@/features/admin/view-toggle";
import { useAdminUsers, useSetUserActive } from "@/hooks/queries/use-admin";
import { DEFAULT_TIMEZONE } from "@/lib/constants/app";
import { downloadCsv } from "@/lib/csv";
import { getErrorMessage } from "@/lib/data";
import { formatNumericDate, getFullName, normalizeSearch, toZonedDate } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/permissions";
import { getZonedNow } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { AdminUserSummary } from "@/types";

type UserFilter = "all" | "owners" | "team" | "no_business" | "super_admin" | "disabled";

const FILTERS: { value: UserFilter; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "owners", label: "Propietarios" },
  { value: "team", label: "Equipos" },
  { value: "no_business", label: "Sin negocio" },
  { value: "super_admin", label: "Super admin" },
  { value: "disabled", label: "Desactivadas" },
];


function matchesFilter({ user, memberships }: AdminUserSummary, filter: UserFilter) {
  switch (filter) {
    case "owners":
      return memberships.some((m) => m.role === "owner");
    case "team":
      return memberships.some((m) => m.role !== "owner");
    case "no_business":
      return !user.platformRole && memberships.length === 0;
    case "super_admin":
      return Boolean(user.platformRole);
    case "disabled":
      return !user.isActive;
    default:
      return true;
  }
}

export default function AdminUsersPage() {
  const users = useAdminUsers();
  const setActive = useSetUserActive();
  const setPassword = useSetPasswordDialog();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<UserFilter>("all");
  const [view, setView] = useViewPreference("usuarios");
  // Se conserva el usuario al cerrar para que el texto no cambie durante la animación.
  const [toggleDialog, setToggleDialog] = useState<{ open: boolean; row: AdminUserSummary | null }>({ open: false, row: null });
  const toggling = toggleDialog.row;
  // La ficha (spec 072), igual: se conserva la cuenta al cerrar. Con la lista recargada, su versión nueva.
  const [detailDialog, setDetailDialog] = useState<{ open: boolean; row: AdminUserSummary | null }>({ open: false, row: null });

  const today = getZonedNow(DEFAULT_TIMEZONE).date;
  const all = users.data ?? [];
  const term = normalizeSearch(search.trim());
  // Los números de los filtros cuentan con la búsqueda: lo que quedaría al tocarlos.
  const searched = all.filter(
    (row) =>
      !term ||
      [getFullName(row.user), row.user.email, ...row.memberships.map((m) => m.businessName)].some((v) => normalizeSearch(v).includes(term)),
  );
  const rows = searched.filter((row) => matchesFilter(row, filter));
  const count = (value: UserFilter) => all.filter((row) => matchesFilter(row, value)).length;
  /** Lo que se ve en la lista, con la búsqueda y el filtro. */
  const exportCsv = () =>
    downloadCsv(
      [
        ["Nombre", "Email", "Negocio", "Rol", "Última vez", "Alta", "Estado"],
        ...rows.map(({ user, memberships, lastSignInAt }) => [
          getFullName(user),
          user.email,
          memberships.map((m) => m.businessName).join(", "),
          user.platformRole ? "Super admin" : memberships.map((m) => ROLE_LABELS[m.role]).join(", ") || "Sin negocio",
          lastSignInAt ? formatNumericDate(toZonedDate(lastSignInAt)) : lastSignInAt === null ? "Nunca" : "",
          formatNumericDate(toZonedDate(user.createdAt)),
          user.isActive ? "Activa" : "Desactivada",
        ]),
      ],
      `usuarios-${today}.csv`,
    );
  const requestPassword = (row: AdminUserSummary) => {
    const name = getFullName(row.user);
    setPassword.request({ id: row.user.id, name, email: row.user.email, phone: row.user.phone });
  };
  const requestToggle = (row: AdminUserSummary) => setToggleDialog({ open: true, row });
  const openDetail = (row: AdminUserSummary) => setDetailDialog({ open: true, row });
  const detailRow = all.find((row) => row.user.id === detailDialog.row?.user.id) ?? detailDialog.row;

  return (
    <div className="@container space-y-3 sm:space-y-4">
      <PageTitle title="Usuarios" />
      <PageHeader
        title="Usuarios"
        description="Todas las cuentas de la plataforma."
        actions={
          all.length > 0 && (
            <Button variant="outline" size="lg" onClick={exportCsv} disabled={rows.length === 0}>
              <Download /> Exportar CSV
            </Button>
          )
        }
      />

      {users.isPending ? (
        <>
          <FigureRowSkeleton count={3} />
          <Skeleton className="h-64 rounded-xl" />
        </>
      ) : (
        users.data && (
          <>
            <AccountsFigures
              rows={all}
              today={today}
              withoutBusiness={count("no_business")}
              onlyWithout={filter === "no_business"}
              onWithout={() => setFilter(filter === "no_business" ? "all" : "no_business")}
            />
            <AccountsCharts rows={all} today={today} />
          </>
        )
      )}

      <div className="space-y-3">
        <div className="flex gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              aria-label="Buscar usuarios"
              placeholder="Buscar por nombre, email o negocio…"
              className="h-9 bg-background pl-9 text-ellipsis"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="@max-[42rem]:hidden">
            <ViewToggle value={view} onChange={setView} />
          </div>
        </div>
        <FilterChips
          label="Tipo de cuenta"
          value={filter}
          onChange={setFilter}
          options={FILTERS.map((option) => ({ ...option, count: searched.filter((row) => matchesFilter(row, option.value)).length }))}
        />
      </div>

      {users.isPending ? (
        <div className="grid grid-cols-1 gap-4 @[36rem]:grid-cols-2 @[62rem]:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-44 rounded-xl" />
          ))}
        </div>
      ) : users.isError ? (
        <ErrorState onRetry={() => users.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Search}
          title="Sin resultados"
          description="No hay usuarios que coincidan con la búsqueda o el filtro."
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
      ) : (
        <>
          {/* En el celular siempre tarjetas; desde tablets, lo que se eligió. */}
          <ul className={cn("grid grid-cols-1 gap-3 sm:gap-4", view === "lista" ? "@[42rem]:hidden" : "@[36rem]:grid-cols-2 @[62rem]:grid-cols-3")}>
            {rows.map((row) => (
              <li key={row.user.id}>
                <UserCard
                  row={row}
                  today={today}
                  onOpen={() => openDetail(row)}
                  onPassword={() => requestPassword(row)}
                  onToggle={() => requestToggle(row)}
                />
              </li>
            ))}
          </ul>
          {view === "lista" && (
            <div className="@max-[42rem]:hidden">
              <UsersTable rows={rows} today={today} onOpen={openDetail} onPassword={requestPassword} onToggle={requestToggle} />
            </div>
          )}
        </>
      )}

      <UserDetailDialog
        row={detailRow}
        open={detailDialog.open}
        onOpenChange={(open) => setDetailDialog((current) => ({ ...current, open }))}
        onPassword={requestPassword}
        onToggle={requestToggle}
      />
      {setPassword.dialog}
      <ConfirmDialog
        open={toggleDialog.open}
        onOpenChange={(open) => setToggleDialog((current) => ({ ...current, open }))}
        title={
          toggling?.user.isActive
            ? `¿Desactivar el acceso de ${toggling ? getFullName(toggling.user) : ""}?`
            : `¿Reactivar el acceso de ${toggling ? getFullName(toggling.user) : ""}?`
        }
        description={
          toggling?.user.isActive
            ? "No podrá iniciar sesión hasta que lo reactives. Sus datos y los de su negocio se conservan."
            : "Podrá volver a iniciar sesión con su contraseña."
        }
        confirmLabel={toggling?.user.isActive ? "Desactivar" : "Reactivar"}
        destructive={toggling?.user.isActive}
        onConfirm={async () => {
          if (!toggling) return;
          try {
            await setActive.mutateAsync({ userId: toggling.user.id, isActive: !toggling.user.isActive });
            toast.success(toggling.user.isActive ? "Acceso desactivado" : "Acceso reactivado");
          } catch (error) {
            toast.error(getErrorMessage(error));
            throw error;
          }
        }}
      />
    </div>
  );
}
