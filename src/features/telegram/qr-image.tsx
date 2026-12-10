import { useMemo } from "react";
import { renderSVG } from "uqr";
import { cn } from "@/lib/utils";

/**
 * Un código QR para abrir un enlace con la cámara del celular. Blanco a propósito, también en el modo oscuro: el QR
 * necesita fondo blanco para escanearse (spec 019).
 */
export function QrImage({ value, label, className }: { value: string; label: string; className?: string }) {
  const src = useMemo(
    () => `data:image/svg+xml;utf8,${encodeURIComponent(renderSVG(value, { pixelSize: 6, border: 2 }))}`,
    [value],
  );
  return (
    <div className={cn("flex size-44 shrink-0 items-center justify-center rounded-xl border bg-white p-2", className)}>
      <img src={src} alt={label} className="size-full" />
    </div>
  );
}
