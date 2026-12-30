import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** Lo que va al lado del título en el celular, en lugar de `actions` (spec 083): pocos botones, de ícono o cortos. */
  mobileActions?: ReactNode;
}

export function PageHeader({ title, description, actions, mobileActions }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className={cn("min-w-0 space-y-1", mobileActions && "max-sm:flex max-sm:flex-wrap max-sm:items-start max-sm:justify-between max-sm:gap-x-3 max-sm:gap-y-2 max-sm:space-y-0")}>
        <div className={cn("min-w-0 space-y-1", mobileActions && "max-sm:grow")}>
          <h1 className={cn("text-3xl font-extrabold tracking-[-0.02em]", mobileActions && "max-sm:text-[1.625rem] max-sm:leading-tight max-[379px]:text-[1.375rem] max-[339px]:text-xl")}>{title}</h1>
          {/* Su ancho no cuenta: los botones bajan de línea sólo si no caben junto al título. */}
          {description && <p className={cn("text-muted-foreground", mobileActions && "max-sm:w-0 max-sm:min-w-full max-sm:text-sm")}>{description}</p>}
        </div>
        {mobileActions && <div className="flex shrink-0 items-center gap-2 sm:hidden">{mobileActions}</div>}
      </div>
      {actions && (
        // En el celular los botones llenan cada fila; desde sm, a su ancho y a la derecha. Si el único no sale en el celular, su fila tampoco.
        <div
          className={cn(
            "max-sm:has-[>.hidden:only-child]:hidden flex flex-wrap items-center gap-2 max-sm:[&>*:not([data-size^=icon])]:grow sm:shrink-0 sm:justify-end sm:max-lg:max-w-[60%]",
            mobileActions && "max-sm:hidden",
          )}
        >
          {actions}
        </div>
      )}
    </div>
  );
}
