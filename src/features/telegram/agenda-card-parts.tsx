import { RotateCw, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { CardTitleIcon } from "@/components/shared/card-title-icon";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * De quién es la agenda: «own», la de quien mira (Configuración → Perfil, «Te llegan…»); «other», la de otro
 * profesional, en su ficha («Le llegan…»).
 */
export type AgendaPerson = "own" | "other";

export interface AgendaCardProps {
  professional: { id: string; displayName: string };
  person: AgendaPerson;
  /** "sm": dentro de la ficha del profesional, que ya es un diálogo. */
  size?: "default" | "sm";
}

/** La tarjeta de las dos, con el ícono en el título como las de Perfil. */
export function AgendaCard({
  icon,
  title,
  badge,
  description,
  size,
  children,
}: {
  icon: LucideIcon;
  title: string;
  badge?: ReactNode;
  description: ReactNode;
  size?: "default" | "sm";
  children?: ReactNode;
}) {
  return (
    <Card size={size}>
      <CardHeader>
        {/* El título y la insignia pasan de línea juntos: el ícono no se queda solo arriba. */}
        <CardTitle className="flex items-center gap-2.5">
          <CardTitleIcon icon={icon} />
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {title}
            {badge}
          </span>
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      {children && <CardContent className="grid gap-4">{children}</CardContent>}
    </Card>
  );
}

/** Mientras llega el estado: la forma de la tarjeta, para que lo de abajo no salte. */
export function AgendaCardSkeleton({ size }: { size?: "default" | "sm" }) {
  return (
    <Card size={size} role="status" aria-label="Cargando">
      <CardHeader>
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </CardHeader>
      <CardContent>
        <Skeleton className="h-9 w-56 max-w-full" />
      </CardContent>
    </Card>
  );
}

/** No llegó el estado: la tarjeta con «Reintentar», sin ocupar más que ella. */
export function AgendaCardError({
  icon,
  title,
  size,
  onRetry,
}: {
  icon: LucideIcon;
  title: string;
  size?: "default" | "sm";
  onRetry: () => void;
}) {
  return (
    <AgendaCard icon={icon} title={title} size={size} description="No pudimos cargar esta parte. Revisa tu conexión.">
      <div>
        <Button type="button" variant="outline" onClick={onRetry}>
          <RotateCw aria-hidden /> Reintentar
        </Button>
      </div>
    </AgendaCard>
  );
}
