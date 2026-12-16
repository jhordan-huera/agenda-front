import { forwardRef, type ReactNode } from "react";
import type { AppIcon } from "./types";

/** Lo que agrega `bold`: un borde del mismo color alrededor del dibujo, que lo engrosa sin cambiar su forma. */
const BOLD = { stroke: "currentColor", strokeWidth: 1.5, strokeLinejoin: "round" } as const;

/**
 * Un ícono de Material Symbols como componente: un `<svg>` de 24 × 24 en el color del texto. `className="size-4"`
 * cambia el tamaño. Sin `aria-label`, los lectores de pantalla lo saltan (es decorativo); con él, es una imagen.
 * Los crea ./material.tsx, que escribe `npm run icons`.
 */
export function materialIcon(name: string, shape: ReactNode, filledShape?: ReactNode): AppIcon {
  const Icon: AppIcon = forwardRef(({ filled = false, bold = false, ...props }, ref) => {
    const labelled = props["aria-label"] !== undefined || props["aria-labelledby"] !== undefined;
    return (
      <svg
        ref={ref}
        width={24}
        height={24}
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden={labelled ? undefined : true}
        role={labelled ? "img" : undefined}
        {...(bold ? BOLD : {})}
        {...props}
      >
        {filled && filledShape ? filledShape : shape}
      </svg>
    );
  });
  Icon.displayName = name;
  return Icon;
}
