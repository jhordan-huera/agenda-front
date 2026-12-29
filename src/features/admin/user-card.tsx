import { UserAvatar } from "@/components/shared/user-avatar";
import { formatNumericDate, getFullName, toZonedDate } from "@/lib/format";
import type { AdminUserSummary, ISODate } from "@/types";
import { UserStatusBadge } from "./business-badges";
import { UserActions, UserBusinesses } from "./user-parts";
import { lastSeenText } from "./users/accounts";

interface UserCardProps {
  row: AdminUserSummary;
  today: ISODate;
  /** Abre su ficha (spec 072): tocar la tarjeta o «Ver ficha» en el menú. */
  onOpen: () => void;
  onPassword: () => void;
  onToggle: () => void;
}

/**
 * Una cuenta en la lista del super admin (spec 007), con su negocio y rol y sus acciones. Toda la tarjeta abre su
 * ficha: el nombre es un botón que la cubre; el menú y los enlaces de los negocios quedan encima.
 */
export function UserCard({ row, today, onOpen, onPassword, onToggle }: UserCardProps) {
  const { user } = row;
  const name = getFullName(user);
  const seen = lastSeenText(row.lastSignInAt, today);
  return (
    <article className="relative flex h-full flex-col rounded-xl bg-card ring-1 ring-foreground/10 transition-shadow hover:shadow-md has-focus-visible:ring-2 has-focus-visible:ring-ring">
      <div className="flex items-start gap-3 p-4 pb-3">
        <UserAvatar name={name} src={user.avatarUrl} className="size-11" />
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold" title={name}>
            <button
              type="button"
              onClick={onOpen}
              className="cursor-pointer text-left outline-none after:absolute after:inset-0 after:rounded-xl"
              aria-label={`Ver la ficha de ${name}`}
            >
              {name}
            </button>
          </h3>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        </div>
        <UserActions row={row} onOpen={onOpen} onPassword={onPassword} onToggle={onToggle} />
      </div>
      <div className="space-y-0.5 px-4 pb-4 text-sm">
        <UserBusinesses row={row} />
      </div>
      <div className="mt-auto flex items-center justify-between gap-3 border-t px-4 py-3 text-xs text-muted-foreground">
        <span>{seen ? (seen === "Nunca" ? "Nunca entró" : `Entró: ${seen.charAt(0).toLowerCase()}${seen.slice(1)}`) : `Alta ${formatNumericDate(toZonedDate(user.createdAt))}`}</span>
        <UserStatusBadge active={user.isActive} />
      </div>
    </article>
  );
}
