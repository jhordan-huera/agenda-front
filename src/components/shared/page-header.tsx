import type { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 space-y-1">
        <h1 className="text-3xl font-extrabold tracking-[-0.02em]">{title}</h1>
        {description && <p className="text-muted-foreground">{description}</p>}
      </div>
      {actions && (
        // En el celular los botones llenan cada fila; desde sm, a su ancho y a la derecha. Si el único no sale en el celular, su fila tampoco.
        <div className="max-sm:has-[>.hidden:only-child]:hidden flex flex-wrap items-center gap-2 max-sm:[&>*:not([data-size^=icon])]:grow sm:shrink-0 sm:justify-end sm:max-lg:max-w-[60%]">{actions}</div>
      )}
    </div>
  );
}
