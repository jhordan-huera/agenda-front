import { Pencil, Trash2 } from "@/components/icons";
import { createElement } from "react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getCategoryIcon } from "@/features/categories/category-icons";
import { formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AdminBusinessCategory } from "@/types";
import { FigureChip } from "../figure-card";

interface CategoriesTableProps {
  categories: AdminBusinessCategory[];
  onEdit: (category: AdminBusinessCategory) => void;
  onDelete: (category: AdminBusinessCategory) => void;
}

/** Las categorías en lista (spec 081), donde cabe entera; en el celular, sus tarjetas. */
export function CategoriesTable({ categories, onEdit, onDelete }: CategoriesTableProps) {
  return (
    <div className="panel-rise overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent [&>th]:text-xs [&>th]:text-muted-foreground">
            <TableHead className="pl-4">Categoría</TableHead>
            <TableHead>Primer servicio</TableHead>
            <TableHead>Historia clínica</TableHead>
            <TableHead className="text-right">Negocios</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead className="w-20 pr-4">
              <span className="sr-only">Acciones</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {categories.map((category) => {
            const inUse = category.businessCount > 0;
            return (
              <TableRow key={category.id}>
                <TableCell className="py-2.5 pl-4">
                  <div className="flex items-center gap-3">
                    <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-lg", category.isActive ? "bg-accent text-ink" : "bg-muted text-muted-foreground")}>
                      {createElement(getCategoryIcon(category.icon), { className: "size-[18px]" })}
                    </span>
                    <span className={cn("font-semibold", !category.isActive && "text-muted-foreground")}>{category.name}</span>
                  </div>
                </TableCell>
                <TableCell className="w-[36%] max-w-0 text-muted-foreground" title={category.suggestedService.name}>
                  <span className="flex gap-1.5">
                    <span className="truncate">{category.suggestedService.name}</span>
                    <span className="shrink-0">· {formatDuration(category.suggestedService.durationMinutes)}</span>
                  </span>
                </TableCell>
                <TableCell>{category.isHealth ? "Sí" : <span className="text-muted-foreground">No</span>}</TableCell>
                <TableCell className={cn("text-right tabular-nums", inUse ? "font-semibold" : "text-muted-foreground")}>{category.businessCount}</TableCell>
                <TableCell>
                  <FigureChip tone={category.isActive ? "good" : "plain"}>{category.isActive ? "Activa" : "Inactiva"}</FigureChip>
                </TableCell>
                <TableCell className="pr-4">
                  <div className="flex justify-end gap-0.5">
                    <Button variant="ghost" size="icon-sm" aria-label={`Editar ${category.name}`} onClick={() => onEdit(category)}>
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Eliminar ${category.name}`}
                      disabled={inUse}
                      title={inUse ? "En uso: desactívala en lugar de eliminarla" : undefined}
                      onClick={() => onDelete(category)}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
