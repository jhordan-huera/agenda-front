import { MoreHorizontal, Pencil, Power, Trash2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { Service } from "@/types";

export interface ServiceItemProps {
  service: Service;
  /** Personas por sesión que cuentan (1 si el negocio no tiene las citas con varios pacientes). */
  people: number;
  /** Algún profesional activo lo atiende: sin eso no sale en la página de reservas. */
  offered: boolean;
  onEdit: (service: Service) => void;
  onToggleActive: (service: Service) => void;
  onDelete: (service: Service) => void;
}

/** El menú de un servicio, en su tarjeta y en su fila. */
export function ServiceActions({ service, onEdit, onToggleActive, onDelete, className }: Pick<ServiceItemProps, "service" | "onEdit" | "onToggleActive" | "onDelete"> & { className?: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" className={className} aria-label={`Acciones para ${service.name}`}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onSelect={() => onEdit(service)}>
          <Pencil /> Editar
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onToggleActive(service)}>
          <Power /> {service.isActive ? "Desactivar" : "Activar"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onDelete(service)}>
          <Trash2 /> Eliminar
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
