import { Building, Copy, KeyRound, Mail, Phone, ShieldAlert, ShieldCheck, UserCheck, UserX } from "@/components/icons";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdminUser } from "@/hooks/queries/use-admin";
import { getErrorMessage } from "@/lib/data";
import { formatDateTime, formatNumericDate, getFullName, toZonedDate } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/permissions";
import type { AdminUserDetail, AdminUserSummary } from "@/types";
import { UserStatusBadge } from "./business-badges";

interface UserDetailDialogProps {
  /** La cuenta de la lista: lo que ya se sabe se ve enseguida; el resto llega de su ficha. */
  row: AdminUserSummary | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPassword: (row: AdminUserSummary) => void;
  onToggle: (row: AdminUserSummary) => void;
}

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copiado`);
  } catch {
    toast.error("No se pudo copiar");
  }
}

/** Título pequeño de cada bloque de la ficha. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2 border-t px-5 py-4">
      <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{title}</h3>
      {children}
    </section>
  );
}

/** Una línea «dato: valor» del bloque «Acceso». */
function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right whitespace-nowrap">{children}</dd>
    </div>
  );
}

function ContactLine({ icon, value, empty, what }: { icon: ReactNode; value: string; empty: string; what: string }) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="text-muted-foreground [&_svg]:size-4">{icon}</span>
      {value ? (
        <>
          <span className="min-w-0 flex-1 break-all">{value}</span>
          <Button variant="ghost" size="icon-sm" aria-label={`Copiar ${what.toLowerCase()}`} onClick={() => copy(value, what)}>
            <Copy />
          </Button>
        </>
      ) : (
        <span className="flex-1 text-muted-foreground">{empty}</span>
      )}
    </div>
  );
}

function AccessFacts({ detail, failed, createdAt }: { detail: AdminUserDetail | undefined; failed: boolean; createdAt: string }) {
  // Sin la ficha: esqueletos mientras carga; si falló, una raya (el motivo va en «Actividad reciente»).
  const pending = failed ? <span className="text-muted-foreground">—</span> : <Skeleton className="h-4 w-28" />;
  return (
    <dl className="space-y-2">
      <Fact label="Último acceso">
        {!detail ? pending : detail.lastSignInAt ? formatDateTime(detail.lastSignInAt) : <span className="text-muted-foreground">Nunca</span>}
      </Fact>
      <Fact label="Sesiones abiertas">{!detail ? pending : <span className="tabular-nums">{detail.openSessions}</span>}</Fact>
      <Fact label="Verificación en dos pasos">
        {!detail ? (
          pending
        ) : detail.twoFactorEnabled ? (
          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="size-3.5" aria-hidden /> Activada
          </span>
        ) : (
          <span className="text-muted-foreground">No activada</span>
        )}
      </Fact>
      {detail?.passwordChangeRequired && (
        <Fact label="Contraseña">
          <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
            <ShieldAlert className="size-3.5" aria-hidden /> Temporal, sin cambiar
          </span>
        </Fact>
      )}
      <Fact label="Alta">{formatNumericDate(toZonedDate(createdAt))}</Fact>
    </dl>
  );
}

function RecentActivity({ detail }: { detail: AdminUserDetail | undefined }) {
  if (!detail) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
      </div>
    );
  }
  if (detail.recentActivity.length === 0) return <p className="text-sm text-muted-foreground">Sin actividad</p>;
  return (
    <ol className="space-y-3">
      {detail.recentActivity.map((entry) => (
        <li key={entry.id} className="text-sm">
          <p className="line-clamp-2">{entry.summary}</p>
          <p className="text-xs text-muted-foreground">
            {formatDateTime(entry.createdAt)}
            {entry.businessName && ` · ${entry.businessName}`}
          </p>
        </li>
      ))}
    </ol>
  );
}

/**
 * La ficha de una cuenta en /admin → Usuarios (spec 072): una ventana centrada con el fondo difuminado. Muestra
 * enseguida lo que trae la lista y pide a la API cómo entra y sus últimas acciones.
 */
export function UserDetailDialog({ row, open, onOpenChange, onPassword, onToggle }: UserDetailDialogProps) {
  const detail = useAdminUser(open && row ? row.user.id : null);
  if (!row) return null;
  // Con la ficha cargada, sus datos (más nuevos: p. ej. tras desactivar); mientras tanto, los de la lista.
  const current = detail.data ?? row;
  const { user, memberships } = current;
  const name = getFullName(user);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[90dvh] gap-0 overflow-y-auto p-0 sm:max-w-lg"
        overlayClassName="bg-black/30 supports-backdrop-filter:backdrop-blur-sm dark:bg-black/60"
      >
        <div className="flex items-start gap-4 px-5 pt-5 pb-4 pr-12">
          <UserAvatar name={name} src={user.avatarUrl} size="lg" className="size-14" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <DialogTitle className="text-lg leading-tight font-semibold break-words">{name}</DialogTitle>
            <DialogDescription className="break-all">{user.email}</DialogDescription>
            <div className="flex flex-wrap items-center gap-1.5">
              <UserStatusBadge active={user.isActive} />
              {user.platformRole && (
                <Badge>
                  <ShieldCheck /> Super admin
                </Badge>
              )}
            </div>
          </div>
        </div>

        <Section title="Contacto">
          <ContactLine icon={<Mail />} value={user.email} empty="Sin email" what="Email" />
          <ContactLine icon={<Phone />} value={user.phone} empty="Sin teléfono" what="Teléfono" />
        </Section>

        <Section title="Negocios">
          {memberships.length === 0 ? (
            <p className="text-sm text-muted-foreground">{user.platformRole ? "Equipo de la plataforma" : "Sin negocio"}</p>
          ) : (
            <ul className="space-y-1.5">
              {memberships.map((m) => (
                <li key={m.businessId} className="flex items-center gap-3 text-sm">
                  <Building className="size-4 text-muted-foreground" aria-hidden />
                  <Link to={`/admin/businesses/${m.businessId}`} className="min-w-0 flex-1 truncate font-medium hover:underline">
                    {m.businessName}
                  </Link>
                  <span className="text-muted-foreground">{ROLE_LABELS[m.role]}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Acceso">
          <AccessFacts detail={detail.data} failed={detail.isError} createdAt={user.createdAt} />
        </Section>

        <Section title="Actividad reciente">
          {detail.isError ? (
            <p className="text-sm text-muted-foreground">
              {getErrorMessage(detail.error, "No se pudo cargar.")}{" "}
              <button type="button" className="underline underline-offset-3 hover:text-foreground" onClick={() => detail.refetch()}>
                Reintentar
              </button>
            </p>
          ) : (
            <RecentActivity detail={detail.data} />
          )}
        </Section>

        {/* Fijos abajo: en una pantalla baja la ficha se desplaza y los botones siguen a la vista. */}
        {!user.platformRole && (
          <div className="sticky bottom-0 flex flex-col-reverse gap-2 border-t bg-popover px-5 py-4 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => onPassword(current)}>
              <KeyRound /> Cambiar contraseña
            </Button>
            <Button variant={user.isActive ? "destructive" : "outline"} onClick={() => onToggle(current)}>
              {user.isActive ? <UserX /> : <UserCheck />}
              {user.isActive ? "Desactivar acceso" : "Reactivar acceso"}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
