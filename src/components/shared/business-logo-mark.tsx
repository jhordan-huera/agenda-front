import { useState } from "react";
import { cn } from "@/lib/utils";
import { BrandMark } from "./brand-mark";

/**
 * El símbolo del menú del panel (spec 056, pedido del dueño): el logo del negocio en lugar del calendario de
 * Agenda360. Va en un hueco fijo de 36 px, así cambiar del uno al otro no mueve nada.
 * - Con logo: entero (sin recortar ni deformar) sobre una placa blanca, también en el modo oscuro, como en la página
 *   de reservas: un logo oscuro con fondo transparente no desaparece (spec 019).
 * - Sin logo, o si la imagen no carga: el calendario de siempre. Un logo nuevo (otra dirección) se vuelve a intentar.
 */
export function BusinessLogoMark({ logoUrl, className }: { logoUrl: string | null | undefined; className?: string }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showLogo = Boolean(logoUrl) && failedUrl !== logoUrl;

  return (
    <span
      aria-hidden
      className={cn(
        // Una fila y una columna del tamaño del hueco: sin ellas, un logo alto estira la fila y se recorta.
        "grid size-9 shrink-0 grid-cols-1 grid-rows-1 place-items-center overflow-hidden rounded-lg",
        showLogo && "border bg-white p-1 dark:bg-white",
        className,
      )}
    >
      {showLogo ? (
        <img src={logoUrl!} alt="" className="size-full object-contain" onError={() => setFailedUrl(logoUrl ?? null)} />
      ) : (
        <BrandMark />
      )}
    </span>
  );
}
