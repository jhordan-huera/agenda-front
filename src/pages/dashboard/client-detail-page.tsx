import {
  ArrowLeft,
  CalendarPlus,
  Clock,
  IdCard,
  Mail,
  MapPin,
  MoreHorizontal,
  Pencil,
  Phone,
  Trash2,
  UserPen,
  UserX,
} from "@/components/icons";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageTitle } from "@/components/shared/page-title";
import { ActiveBadge, StatusBadge } from "@/components/shared/status-badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { VerifyBadge } from "@/components/shared/verify-badge";
import { WhatsAppIcon } from "@/components/shared/whatsapp-icon";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AppointmentListItem } from "@/features/appointments/appointment-list-item";
import { getServiceName } from "@/features/appointments/appointment-utils";
import { ClaimReview } from "@/features/appointments/claim-review";
import { useAppointmentDialogs } from "@/features/appointments/use-appointment-dialogs";
import { usePermissions } from "@/features/auth/use-permissions";
import { MetricStrip } from "@/features/dashboard/metric-strip";
import { ClinicalRecordTab } from "@/features/clinical/clinical-record-tab";
import { ClinicalSupportNotice } from "@/features/clinical/clinical-support-notice";
import { useClinicalAccess, useClinicalSupportBlocked } from "@/features/clinical/use-clinical-access";
import { ClientFormDialog } from "@/features/clients/client-form-dialog";
import { ClientNotesCard } from "@/features/clients/client-notes-card";
import { NextVisitCard } from "@/features/clients/next-visit-card";
import { WhatsAppConsentRow } from "@/features/clients/whatsapp-consent-row";
import { getClientSummary, summarizeByClient } from "@/features/clients/client-summary";
import { DeleteClientDialog } from "@/features/clients/delete-client-dialog";
import { clientMissingFields, missingDataText } from "@/features/clients/missing-fields";
import { ClientControls } from "@/features/control-reminders/client-controls";
import { ClientLoyaltyCard } from "@/features/loyalty/client-loyalty-card";
import { PendingPaymentsCard } from "@/features/payments/pending-payments-card";
import { useAgendas } from "@/features/professionals/use-agendas";
import { PatientFeedbackCard } from "@/features/reports/patient-feedback-card";
import { useCurrentBusiness } from "@/hooks/queries/use-account";
import { useAppointments } from "@/hooks/queries/use-appointments";
import { useClient } from "@/hooks/queries/use-clients";
import { useLookups } from "@/hooks/queries/use-lookups";
import { useBusinessNow } from "@/hooks/use-business-now";
import { cancelReasonLabel } from "@/lib/constants/appointment-status";
import { capitalize, formatCurrency, formatShortDate, formatTimeRange, plural, toZonedDate } from "@/lib/format";
import { isPast } from "@/lib/time";
import { getWhatsAppUrl } from "@/lib/whatsapp";

/** Las citas pasadas que se ven de entrada; las demás, con «Ver todas» (spec 083). */
const HISTORY_LIMIT = 10;

export default function ClientDetailPage() {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const clientQuery = useClient(id);
  const { data: business } = useCurrentBusiness();
  const now = useBusinessNow(business?.timezone);
  const appointmentsQuery = useAppointments({ clientId: id });
  const { servicesById } = useLookups();
  // Los controles (spec 051): sólo si algún servicio tiene «Volver en».
  const controlsOn = [...servicesById.values()].some((service) => service.returnAfterDays);
  const dialogs = useAppointmentDialogs();
  const { can } = usePermissions();
  const clinicalAccess = useClinicalAccess();
  // En modo soporte la pestaña sigue, con el aviso de privacidad en lugar de la historia (spec 025).
  const supportBlocked = useClinicalSupportBlocked();
  const clinicalTab = clinicalAccess || supportBlocked;
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get("tab");
  const tab = requested === "citas" || (clinicalTab && requested === "historia") ? requested : "resumen";
  const agendas = useAgendas();
  const [wholeHistory, setWholeHistory] = useState(false);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const appointments = useMemo(() => appointmentsQuery.data ?? [], [appointmentsQuery.data]);
  const summary = getClientSummary(summarizeByClient(appointments, now), id);
  const upcoming = appointments.filter((a) => !isPast(a.date, a.startTime, now) && a.status !== "cancelled");
  const history = appointments.filter((a) => isPast(a.date, a.startTime, now) || a.status === "cancelled").reverse();
  const statsLoading = appointmentsQuery.isPending;
  const shownHistory = wholeHistory ? history : history.slice(0, HISTORY_LIMIT);

  if (clientQuery.isPending) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-16 w-72" />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      </div>
    );
  }
  if (clientQuery.isError) return <ErrorState onRetry={() => clientQuery.refetch()} />;

  const client = clientQuery.data;
  const whatsAppUrl =
    client?.phone && business
      ? getWhatsAppUrl(client.phone, business.timezone, `Hola ${client.name.split(" ")[0]}, te escribimos de ${business.name}.`)
      : null;
  if (!client) {
    return (
      <EmptyState
        icon={UserX}
        title="Cliente no encontrado"
        description="Puede que haya sido eliminado o que el enlace sea incorrecto."
        action={
          <Button asChild variant="outline">
            <Link to="/dashboard/clients">
              <ArrowLeft /> Volver a clientes
            </Link>
          </Button>
        }
      />
    );
  }

  const missing = clientMissingFields(client, business);

  const overview = (
    <div className="@container space-y-4 sm:space-y-6">
      {statsLoading ? (
        <Skeleton className="h-24 rounded-xl" />
      ) : (
        <NextVisitCard
          appointment={upcoming[0]}
          serviceName={upcoming[0] ? getServiceName(servicesById, upcoming[0].serviceId) : ""}
          professionalName={agendas.multiple && upcoming[0] ? agendas.byId(upcoming[0].professionalId)?.displayName : undefined}
          now={now}
          onOpen={dialogs.openDetails}
          onCreate={() => dialogs.openCreate({ clientId: client.id })}
        />
      )}
      {!statsLoading && upcoming.length === 0 && business && <ClientControls clientId={client.id} business={business} enabled={controlsOn} />}

      <MetricStrip
        loading={statsLoading}
        className="md:grid-cols-4 2xl:grid-cols-4"
        metrics={[
          { label: "Atendidas", value: summary.completed },
          { label: "No asistió", value: summary.noShow },
          { label: "Canceló", value: summary.cancelled },
          { label: "Total gastado", value: formatCurrency(summary.totalSpent, business?.currency) },
        ]}
      />

      <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 @[52rem]:grid-cols-3">
        <div className="min-w-0 space-y-4 sm:space-y-6 @[52rem]:col-span-2">
          <PendingPaymentsCard client={client} business={business} appointments={appointments} onOpen={dialogs.openDetails} />
          <ClientNotesCard client={client} />
          {/* Sus opiniones en la encuesta después de la cita (spec 048): sólo para quien ve Reportes. */}
          {can("reports.view") && <PatientFeedbackCard clientId={client.id} hideWhenEmpty />}
        </div>

        <div className="min-w-0 space-y-4 sm:space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Información</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="flex items-center gap-3">
                <IdCard className="size-4 text-muted-foreground" aria-hidden />
                {client.documentId ? (
                  <span>
                    Cédula <span className="font-mono">{client.documentId}</span>
                  </span>
                ) : (
                  <span className="text-muted-foreground">Sin cédula</span>
                )}
              </p>
              <p className="flex items-center gap-3">
                <Phone className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                {client.phone ? (
                  <a href={`tel:${client.phone}`} className="font-mono hover:underline">
                    {client.phone}
                  </a>
                ) : (
                  "Sin teléfono"
                )}
              </p>
              <p className="flex items-center gap-3">
                <Mail className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                {client.email ? (
                  <a href={`mailto:${client.email}`} className="min-w-0 text-[0.8125rem] wrap-anywhere hover:underline">
                    {client.email}
                  </a>
                ) : (
                  "Sin email"
                )}
              </p>
              <p className="flex items-start gap-3">
                <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                {client.address || "Sin dirección"}
              </p>
              {/* Spec 060: sólo en los negocios que habilitó el super admin. */}
              {business && <WhatsAppConsentRow client={client} business={business} canEdit={can("clients.manage")} />}
              <dl className="grid grid-cols-2 gap-3 border-t pt-3">
                <div>
                  <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock className="size-3.5" aria-hidden /> Última cita
                  </dt>
                  <dd className="mt-0.5 font-medium">
                    {summary.lastAppointment ? capitalize(formatShortDate(summary.lastAppointment.date)) : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <CalendarPlus className="size-3.5" aria-hidden /> Próxima cita
                  </dt>
                  <dd className="mt-0.5 font-medium">
                    {summary.nextAppointment
                      ? `${capitalize(formatShortDate(summary.nextAppointment.date))} · ${summary.nextAppointment.startTime}`
                      : "—"}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>
          {/* La tarjeta de fidelización (spec 052): al final, para que nada salte cuando llega. */}
          {business && <ClientLoyaltyCard client={client} business={business} />}
        </div>
      </div>
    </div>
  );

  const visits = (
    <div className="space-y-4 sm:space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Próximas citas</CardTitle>
        </CardHeader>
        <CardContent>
          {upcoming.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No tiene citas programadas.</p>
          ) : (
            <ul className="-mx-3">
              {upcoming.map((appointment) => (
                <AppointmentListItem
                  key={appointment.id}
                  appointment={appointment}
                  title={getServiceName(servicesById, appointment.serviceId)}
                  subtitle={formatTimeRange(appointment.startTime, appointment.endTime)}
                  showDate
                  onClick={dialogs.openDetails}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card className="gap-0 pb-0">
        <CardHeader className="pb-4">
          <CardTitle>Historial de citas</CardTitle>
        </CardHeader>
        {history.length === 0 ? (
          <p className="px-4 pb-8 text-center text-sm text-muted-foreground">Todavía no hay citas en el historial.</p>
        ) : (
          <>
            {/* En el móvil, tarjetas como las de "Próximas citas"; desde sm, la tabla (menos con el menú al lado y poco ancho). */}
            <ul className="px-1 pb-3 sm:hidden lg:max-xl:block">
              {shownHistory.map((appointment) => (
                <AppointmentListItem
                  key={appointment.id}
                  appointment={appointment}
                  title={getServiceName(servicesById, appointment.serviceId)}
                  subtitle={formatCurrency(appointment.price)}
                  showDate
                  onClick={dialogs.openDetails}
                />
              ))}
            </ul>
            <div className="hidden sm:block lg:max-xl:hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50 hover:bg-muted/50">
                    <TableHead className="pl-4">Fecha</TableHead>
                    <TableHead>Servicio</TableHead>
                    <TableHead className="hidden sm:table-cell">Precio</TableHead>
                    <TableHead className="pr-4">Estado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shownHistory.map((appointment) => (
                    <TableRow
                      key={appointment.id}
                      className="cursor-pointer"
                      onClick={() => dialogs.openDetails(appointment)}
                    >
                      <TableCell className="pl-4 whitespace-nowrap">
                        {capitalize(formatShortDate(appointment.date))}{" "}
                        <span className="text-muted-foreground">{appointment.startTime}</span>
                      </TableCell>
                      <TableCell className="max-w-40 truncate">
                        {getServiceName(servicesById, appointment.serviceId)}
                      </TableCell>
                      <TableCell className="hidden tabular-nums sm:table-cell">{formatCurrency(appointment.price)}</TableCell>
                      <TableCell className="pr-4">
                        <StatusBadge status={appointment.status} />
                        {/* El motivo al lado de «Cancelada» (spec 058); las de antes no tienen. */}
                        {appointment.status === "cancelled" && appointment.cancelDetails?.reason && (
                          <p className="mt-1 max-w-56 text-xs whitespace-normal text-muted-foreground">
                            {cancelReasonLabel(appointment.cancelDetails)}
                          </p>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {history.length > shownHistory.length && (
              <div className="border-t p-3">
                <Button variant="ghost" className="w-full text-ink hover:text-ink" onClick={() => setWholeHistory(true)}>
                  Ver las {history.length} citas
                </Button>
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageTitle title={client.name} />
      <Link
        to="/dashboard/clients"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Clientes
      </Link>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <UserAvatar name={client.name} size="lg" className="size-12 text-base sm:size-14 sm:text-lg" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl leading-tight font-semibold tracking-tight wrap-anywhere sm:text-2xl">{client.name}</h1>
              <ActiveBadge active={client.isActive} />
              {client.claimedClientId && <VerifyBadge />}
            </div>
            <p className="text-sm text-muted-foreground">
              Cliente desde {formatShortDate(toZonedDate(client.createdAt, business?.timezone))}
              {!statsLoading && `, ${plural(summary.totalAppointments, "cita", "citas")}`}
            </p>
          </div>
        </div>
        <div className="flex gap-2 max-[300px]:flex-wrap">
          <Button size="lg" className="max-sm:flex-1" onClick={() => dialogs.openCreate({ clientId: client.id })}>
            <CalendarPlus /> Nueva cita
          </Button>
          {whatsAppUrl && (
            <Button asChild size="icon-lg" variant="outline" aria-label={`Escribir a ${client.name} por WhatsApp`} title="WhatsApp">
              <a href={whatsAppUrl} target="_blank" rel="noreferrer">
                <WhatsAppIcon />
              </a>
            </Button>
          )}
          <Button size="lg" variant="outline" className="max-[340px]:px-2.5" onClick={() => setEditing(true)}>
            <Pencil /> <span className="max-[340px]:sr-only">Editar</span>
          </Button>
          {can("clients.delete") && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon-lg" variant="outline" aria-label="Más acciones">
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>
                  <Trash2 /> Eliminar cliente
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {/* «Por completar» (spec 012): le faltan datos obligatorios del negocio. «Completar» abre el formulario
          de siempre, que los pide al guardar; con ellos, el aviso desaparece solo. */}
      {missing.length > 0 && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-950 sm:flex-row sm:items-center sm:justify-between dark:border-sky-500/40 dark:bg-sky-500/15 dark:text-sky-200"
        >
          <p className="flex min-w-0 items-start gap-2">
            <UserPen className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              <strong className="font-semibold">{missingDataText(missing)}.</strong> Tu negocio los pide en la ficha de cada
              paciente.
            </span>
          </p>
          <Button size="sm" variant="outline" className="self-start bg-card sm:self-auto" onClick={() => setEditing(true)}>
            <Pencil /> Completar
          </Button>
        </div>
      )}

      {/* «Por verificar» (spec 009): al unirlo a su ficha, este paciente desaparece y se abre la ficha. */}
      {client.claimedClientId && (
        <ClaimReview patient={client} onMerged={(claimed) => navigate(`/dashboard/clients/${claimed.id}`, { replace: true })} />
      )}

      <Tabs value={tab} onValueChange={(value) => setSearchParams(value === "resumen" ? {} : { tab: value }, { replace: true })}>
        <TabsList variant="folder">
          <TabsTrigger value="resumen" className="max-[340px]:px-2.5! max-[300px]:px-1.5! max-[300px]:text-[0.8125rem]!">
            Resumen
          </TabsTrigger>
          <TabsTrigger value="citas" className="max-[340px]:px-2.5! max-[300px]:px-1.5! max-[300px]:text-[0.8125rem]!">
            Citas
          </TabsTrigger>
          {clinicalTab && (
            <TabsTrigger value="historia" className="max-[340px]:px-2.5! max-[300px]:px-1.5! max-[300px]:text-[0.8125rem]!">
              Historia<span className="max-[420px]:sr-only"> clínica</span>
            </TabsTrigger>
          )}
        </TabsList>
        <TabsContent value="resumen" className="mt-3 sm:mt-4">
          {overview}
        </TabsContent>
        <TabsContent value="citas" className="mt-3 sm:mt-4">
          {visits}
        </TabsContent>
        {clinicalTab && (
          <TabsContent value="historia" className="mt-3 sm:mt-4">
            {clinicalAccess ? <ClinicalRecordTab client={client} /> : <ClinicalSupportNotice />}
          </TabsContent>
        )}
      </Tabs>

      {dialogs.dialogs}
      <ClientFormDialog open={editing} onOpenChange={setEditing} client={client} />
      <DeleteClientDialog
        client={deleting ? client : null}
        // Se borran sólo las citas donde es el paciente principal; de las demás (sesiones con varios
        // pacientes) sólo sale él.
        appointmentCount={appointments.filter((appointment) => appointment.clientId === client.id).length}
        onOpenChange={setDeleting}
        redirectTo="/dashboard/clients"
      />
    </div>
  );
}
