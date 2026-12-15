import type { AppIcon } from "@/components/icons";

/** Ícono en el título de una tarjeta (panel de plataforma, spec 007). */
export function CardTitleIcon({ icon: Icon }: { icon: AppIcon }) {
  return (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent text-ink" aria-hidden>
      <Icon className="size-4" />
    </span>
  );
}
