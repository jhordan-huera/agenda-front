import type { MouseEvent } from "react";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatNumericDate, getFullName, toZonedDate } from "@/lib/format";
import type { AdminUserSummary, ISODate } from "@/types";
import { UserStatusBadge } from "./business-badges";
import { UserActions, UserBusinesses } from "./user-parts";
import { lastSeenText } from "./users/accounts";

interface UsersTableProps {
  rows: AdminUserSummary[];
  today: ISODate;
  onOpen: (row: AdminUserSummary) => void;
  onPassword: (row: AdminUserSummary) => void;
  onToggle: (row: AdminUserSummary) => void;
}

/** Un toque en un enlace, un botón o el menú (también el del portal) no abre la ficha. */
const onControl = (event: MouseEvent<HTMLElement>) =>
  event.target instanceof Element && Boolean(event.target.closest("a, button, [role='menuitem']"));

/**
 * Cuentas en lista (spec 007: la vista «Lista», desde tablets). Tocar la fila abre su ficha
 * (spec 072).
 */
export function UsersTable({ rows, today, onOpen, onPassword, onToggle }: UsersTableProps) {
  return (
    <div className="panel-rise overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent [&>th]:text-xs [&>th]:text-muted-foreground">
            <TableHead className="pl-4">Usuario</TableHead>
            <TableHead>Negocio y rol</TableHead>
            <TableHead>Última vez</TableHead>
            <TableHead className="@max-[56rem]:hidden">Alta</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead className="w-12 pr-4">
              <span className="sr-only">Acciones</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => {
            const { user } = row;
            const name = getFullName(user);
            return (
              <TableRow key={user.id} className="cursor-pointer" onClick={(event) => !onControl(event) && onOpen(row)}>
                <TableCell className="w-[32%] max-w-0 pl-4">
                  <div className="flex items-center gap-3">
                    <UserAvatar name={name} src={user.avatarUrl} size="sm" className="size-8" />
                    <div className="min-w-0">
                      <button type="button" className="block max-w-full truncate text-left font-medium hover:underline" onClick={() => onOpen(row)}>
                        {name}
                      </button>
                      <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="w-[38%] max-w-0">
                  <UserBusinesses row={row} />
                </TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">{lastSeenText(row.lastSignInAt, today)}</TableCell>
                <TableCell className="whitespace-nowrap @max-[56rem]:hidden">{formatNumericDate(toZonedDate(user.createdAt))}</TableCell>
                <TableCell>
                  <UserStatusBadge active={user.isActive} />
                </TableCell>
                <TableCell className="pr-4">
                  <UserActions row={row} onOpen={() => onOpen(row)} onPassword={() => onPassword(row)} onToggle={() => onToggle(row)} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
