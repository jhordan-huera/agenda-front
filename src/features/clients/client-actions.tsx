import { useNavigate } from "react-router";
import { Eye, MoreHorizontal, Pencil, Trash2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { Client } from "@/types";

/** El menú de un cliente, en su tarjeta y en su fila. Sin `onDelete` (rol sin permiso) no sale «Eliminar». */
export function ClientActions({ client, onEdit, onDelete, className }: { client: Client; onEdit: (client: Client) => void; onDelete?: (client: Client) => void; className?: string }) {
  const navigate = useNavigate();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" className={className} aria-label={`Acciones para ${client.name}`}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onSelect={() => navigate(`/dashboard/clients/${client.id}`)}>
          <Eye /> Ver ficha
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onEdit(client)}>
          <Pencil /> Editar
        </DropdownMenuItem>
        {onDelete && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onDelete(client)}>
              <Trash2 /> Eliminar
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
