import { CalendarClock, ConciergeBell, Contact, Landmark, Mail, MoreHorizontal, Pencil, Plus, Power, Trash2, UserRound, type AppIcon } from "@/components/icons";
import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { RequirePermission } from "@/components/layout/require-permission";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { PageTitle } from "@/components/shared/page-title";
import { ActiveBadge } from "@/components/shared/status-badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { ViewToggle } from "@/components/shared/view-toggle";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { ProfessionalDot } from "@/features/professionals/professional-select";
import { ProfessionalFormDialog } from "@/features/professionals/professional-form-dialog";
import { useMultiAgendaAccess } from "@/features/professionals/use-agendas";
import { PlanLimitContact } from "@/features/support/plan-limit-contact";
import { useCurrentBusiness, usePlanUsage, useUpdateBusiness } from "@/hooks/queries/use-account";
import { useDeleteProfessional, useProfessionals, useSaveProfessional } from "@/hooks/queries/use-professionals";
import { useServices } from "@/hooks/queries/use-services";
import { useTeam } from "@/hooks/queries/use-team";
import { useErrorToast } from "@/hooks/use-error-toast";
import { useViewPreference } from "@/hooks/use-view-preference";
import { getErrorMessage } from "@/lib/data";
import { cn } from "@/lib/utils";
import type { Professional, ProfessionalScope } from "@/types";

export default function ProfessionalsPage() {
  return (
    <RequirePermission permission="professionals.manage">
      <MultiAgendaOnly />
    </RequirePermission>
  );
}

/** Free y Pro son cuentas individuales: su única agenda se edita en Configuración → Perfil. */
function MultiAgendaOnly() {
  const multiAgenda = useMultiAgendaAccess();
  if (multiAgenda === undefined) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-44 rounded-xl" />
        ))}
      </div>
    );
  }
  if (!multiAgenda) {
    return (
      <>
        <PageTitle title="Profesionales" />
        <EmptyState
          icon={Contact}
          title="Tu cuenta tiene una sola agenda"
          description="Tu especialidad y tu enlace de videollamada se editan en tu perfil. Para trabajar con varios profesionales, cada uno con su agenda, escríbenos."
          action={
            <Button asChild variant="outline">
              <Link to="/dashboard/settings?tab=perfil">Ir a mi perfil</Link>
            </Button>
          }
        />
      </>
    );
  }
  return <ProfessionalsPageContent />;
}

function ProfessionalsPageContent() {
  const professionalsQuery = useProfessionals();
  const usage = usePlanUsage();
  const save = useSaveProfessional();
  const remove = useDeleteProfessional();
  const showError = useErrorToast();
  const [formState, setFormState] = useState<{ open: boolean; professional?: Professional }>({ open: false });
  const [deleting, setDeleting] = useState<Professional | null>(null);
  const [view, setView] = useViewPreference("profesionales");

  const professionals = professionalsQuery.data ?? [];
  const active = professionals.filter((p) => p.isActive).length;
  const limit = usage.data?.limits.professionals ?? null;
  const atLimit = limit !== null && active >= limit;

  const toggleActive = async (professional: Professional) => {
    const { displayName, title, avatarUrl, color, email, meetingUrl, bankAccounts, userId, allServices, serviceIds, notifyNewAppointments, dailyAgenda } =
      professional;
    try {
      await save.mutateAsync({
        id: professional.id,
        input: {
          displayName,
          title,
          avatarUrl,
          color,
          email,
          meetingUrl,
          bankAccounts,
          userId,
          allServices,
          serviceIds,
          notifyNewAppointments,
          dailyAgenda,
          isActive: !professional.isActive,
        },
      });
      toast.success(professional.isActive ? `${displayName} quedó inactivo` : `${displayName} está activo`);
    } catch (error) {
      showError(error);
    }
  };

  const openCreate = () => setFormState({ open: true });
  const Item = view === "tarjetas" ? ProfessionalCard : ProfessionalRow;

  return (
    <div className="@container space-y-4 sm:space-y-6">
      <PageTitle title="Profesionales" />
      <PageHeader
        title="Profesionales"
        description={
          professionalsQuery.isSuccess
            ? `${active} ${active === 1 ? "agenda activa" : "agendas activas"}${limit !== null ? ` de ${limit} contratada${limit === 1 ? "" : "s"}` : ""}`
            : "Quién atiende en tu negocio: cada uno con su agenda."
        }
        actions={
          <>
            {professionals.length > 0 && <ViewToggle value={view} onChange={setView} className="h-10" />}
            <Button size="lg" onClick={openCreate}>
              <Plus /> Nuevo profesional
            </Button>
          </>
        }
        mobileActions={
          <>
            {professionals.length > 0 && <ViewToggle value={view} onChange={setView} className="h-10" />}
            <Button size="icon-lg" aria-label="Nuevo profesional" onClick={openCreate}>
              <Plus />
            </Button>
          </>
        }
      />

      {atLimit && (
        <p role="status" className="rounded-lg border border-highlight bg-highlight/40 px-4 py-3 text-sm">
          {limit === 1
            ? "Tienes contratada una agenda."
            : `Tienes contratadas ${limit} agendas y están en uso.`}{" "}
          Puedes agregar profesionales inactivos; para activar más, escríbenos a <PlanLimitContact />.
        </p>
      )}

      {professionalsQuery.isPending ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-44 rounded-xl" />
          ))}
        </div>
      ) : professionalsQuery.isError ? (
        <ErrorState onRetry={() => professionalsQuery.refetch()} />
      ) : professionals.length === 0 ? (
        <EmptyState icon={Contact} title="Aún no hay profesionales" description="Agrega a quienes atienden en tu negocio." />
      ) : (
        <ul className={view === "tarjetas" ? "grid grid-cols-1 gap-3 @[38rem]:grid-cols-2 @[62rem]:grid-cols-3" : "divide-y rounded-xl border bg-card"}>
          {professionals.map((professional) => (
            <Item
              key={professional.id}
              professional={professional}
              onEdit={() => setFormState({ open: true, professional })}
              onToggleActive={() => toggleActive(professional)}
              onDelete={() => setDeleting(professional)}
            />
          ))}
        </ul>
      )}

      {professionals.length > 1 && <PatientScopeCard />}

      <ProfessionalFormDialog
        open={formState.open}
        onOpenChange={(open) => setFormState((current) => ({ ...current, open }))}
        professional={formState.professional}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`¿Eliminar a ${deleting?.displayName}?`}
        description="Sólo se puede eliminar un profesional sin citas. Si ya atendió, desactívalo: así se conservan su historial y sus reportes."
        confirmLabel="Eliminar"
        destructive
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await remove.mutateAsync(deleting.id);
            toast.success("Profesional eliminado");
          } catch (error) {
            toast.error(getErrorMessage(error));
            throw error;
          }
        }}
      />
    </div>
  );
}

interface ProfessionalItemProps {
  professional: Professional;
  onEdit: () => void;
  onToggleActive: () => void;
  onDelete: () => void;
}

/** Quién entra con su cuenta a esta agenda y qué servicios atiende, en palabras. */
function useProfessionalFacts(professional: Professional) {
  const { data: team = [] } = useTeam();
  const { data: services = [] } = useServices();
  const member = team.find((m) => m.userId === professional.userId);
  return {
    user: member ? `${member.firstName} ${member.lastName} (entra al sistema)` : "Sin usuario",
    services: professional.allServices
      ? "Todos los servicios"
      : services
          .filter((service) => professional.serviceIds.includes(service.id))
          .map((service) => service.name)
          .join(", ") || "Ningún servicio",
  };
}

function ProfessionalActions({ professional, onEdit, onToggleActive, onDelete }: ProfessionalItemProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" className="relative z-10 -mr-1.5" aria-label={`Acciones para ${professional.displayName}`}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={onEdit}>
          <Pencil /> Editar
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to={`/dashboard/schedule?professional=${professional.id}`}>
            <CalendarClock /> Horario y bloqueos
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onToggleActive}>
          <Power /> {professional.isActive ? "Desactivar" : "Activar"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={onDelete}>
          <Trash2 /> Eliminar
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ProfessionalCard(props: ProfessionalItemProps) {
  const { professional } = props;
  const facts = useProfessionalFacts(professional);
  return (
    <li className={cn("rounded-xl border bg-card p-4", !professional.isActive && "bg-muted/50")}>
      <div className="flex items-start gap-3">
        <UserAvatar name={professional.displayName} src={professional.avatarUrl} size="lg" />
        <div className="min-w-0 flex-1">
          <h3 className="flex items-start gap-2 leading-snug font-semibold">
            <ProfessionalDot color={professional.color} className="mt-1.5" />
            <span className="min-w-0 wrap-anywhere">{professional.displayName}</span>
          </h3>
          {professional.title && <p className="text-sm text-muted-foreground">{professional.title}</p>}
          {!professional.isActive && (
            <div className="mt-1">
              <ActiveBadge active={false} />
            </div>
          )}
        </div>
        <ProfessionalActions {...props} />
      </div>
      <dl className="mt-3 grid grid-cols-1 gap-1 border-t pt-3 text-[0.8125rem] text-muted-foreground">
        <Fact icon={ConciergeBell} label="Servicios" lines>
          {facts.services}
        </Fact>
        <Fact icon={UserRound} label="Usuario">
          {facts.user}
        </Fact>
        <Fact icon={Mail} label="Avisos">
          {professional.email ? `${professional.email}${professional.dailyAgenda ? " · agenda diaria" : ""}` : "Sin avisos por email"}
        </Fact>
        <Fact icon={Landmark} label="Cobro por transferencia">
          {describeBankAccounts(professional)}
        </Fact>
      </dl>
    </li>
  );
}

function Fact({ icon: Icon, label, lines, children }: { icon: AppIcon; label: string; lines?: boolean; children: ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <dt className="sr-only">{label}</dt>
      <dd className={cn("min-w-0 wrap-anywhere", lines && "line-clamp-2")}>{children}</dd>
    </div>
  );
}

/** El mismo profesional en una fila de la lista (spec 083). */
function ProfessionalRow(props: ProfessionalItemProps) {
  const { professional } = props;
  const facts = useProfessionalFacts(professional);
  return (
    <li className={cn("flex items-center gap-3 px-3 py-2.5 text-sm sm:px-4", !professional.isActive && "bg-muted/40")}>
      <UserAvatar name={professional.displayName} src={professional.avatarUrl} className="size-9 max-[320px]:hidden" />
      <div className="min-w-0 flex-1">
        <h3 className="flex items-start gap-2 leading-snug font-semibold">
          <ProfessionalDot color={professional.color} className="mt-1.5 size-2" />
          <span className="min-w-0 wrap-anywhere">{professional.displayName}</span>
        </h3>
        <p className="line-clamp-2 text-[0.8125rem] text-muted-foreground">{[professional.title, facts.services].filter(Boolean).join(", ")}</p>
      </div>
      <p className="hidden min-w-0 flex-1 text-[0.8125rem] text-muted-foreground @[44rem]:block">
        <span className="block wrap-anywhere">{facts.user}</span>
        {describeBankAccounts(professional)}
      </p>
      {!professional.isActive && <ActiveBadge active={false} />}
      <ProfessionalActions {...props} />
    </li>
  );
}

/** Resumen de sus datos bancarios: el banco si tiene una cuenta, "2 cuentas bancarias" si tiene varias. */
function describeBankAccounts({ bankAccounts }: Professional): string {
  if (bankAccounts.length === 0) return "Sin cobro por transferencia";
  return bankAccounts.length === 1 ? bankAccounts[0].bank : `${bankAccounts.length} cuentas bancarias`;
}

/** Privacidad entre profesionales: qué pacientes ve quien tiene el rol Profesional. */
function PatientScopeCard() {
  const { data: business } = useCurrentBusiness();
  const update = useUpdateBusiness();
  const options: { value: ProfessionalScope; title: string; description: string }[] = [
    { value: "all", title: "Todos los pacientes", description: "Cada profesional ve la ficha de cualquier paciente del negocio." },
    {
      value: "own",
      title: "Sólo los suyos",
      description: "Ve únicamente a los pacientes con citas en su agenda o que registró él (también en la historia clínica).",
    },
  ];
  const change = async (value: ProfessionalScope) => {
    try {
      await update.mutateAsync({ professionalScope: value });
      toast.success("Guardado");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };
  return (
    <Card className="max-w-3xl">
      <CardHeader>
        <CardTitle>¿Qué pacientes ve cada profesional?</CardTitle>
        <CardDescription>
          Para quienes tienen el rol Profesional (sólo ven su propia agenda). El propietario, los administradores y recepción
          ven a todos.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div role="radiogroup" aria-label="Pacientes que ve cada profesional" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {options.map((option) => {
            const selected = business?.professionalScope === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={!business || update.isPending}
                onClick={() => !selected && change(option.value)}
                className={cn(
                  "rounded-xl border p-3 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                  selected && "border-primary bg-accent hover:bg-accent",
                )}
              >
                <span className="block text-sm font-medium">{option.title}</span>
                <span className="block text-xs text-muted-foreground">{option.description}</span>
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
