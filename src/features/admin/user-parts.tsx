import { IdCard, KeyRound, MoreHorizontal, ShieldCheck, UserCheck, UserX } from "@/components/icons";
import { Link } from "react-router";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getFullName } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/permissions";
import type { AdminUserSummary } from "@/types";

/** Negocios de la cuenta con su rol (o "Super admin" / "Sin negocio"). */
export function UserBusinesses({ row: { user, memberships } }: { row: AdminUserSummary }) {
  if (user.platformRole) {
    return (
      <Badge>
        <ShieldCheck /> Super admin
      </Badge>
    );
  }
  if (memberships.length === 0) return <span className="text-muted-foreground">Sin negocio</span>;
  return memberships.map((m) => (
    <div key={m.businessId} className="min-w-0">
      {/* Encima del botón que cubre la tarjeta (spec 072): el enlace lleva a su negocio, no a la ficha. */}
      <Link to={`/admin/businesses/${m.businessId}`} className="relative z-10 line-clamp-2 w-fit max-w-full [overflow-wrap:anywhere] whitespace-normal hover:underline">
        {m.businessName}
      </Link>
      <p className="text-xs text-muted-foreground">{ROLE_LABELS[m.role]}</p>
    </div>
  ));
}

interface UserActionsProps {
  row: AdminUserSummary;
  onOpen: () => void;
  onPassword: () => void;
  onToggle: () => void;
}

export function UserActions({ row: { user }, onOpen, onPassword, onToggle }: UserActionsProps) {
  if (user.platformRole) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" className="relative z-10" aria-label={`Acciones para ${getFullName(user)}`}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem onSelect={onOpen}>
          <IdCard /> Ver ficha
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onPassword}>
          <KeyRound /> Cambiar contraseña
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant={user.isActive ? "destructive" : "default"} onSelect={onToggle}>
          {user.isActive ? <UserX /> : <UserCheck />}
          {user.isActive ? "Desactivar acceso" : "Reactivar acceso"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
