import type { ForwardRefExoticComponent, RefAttributes, SVGProps } from "react";

/**
 * Las props de un ícono: las de un `<svg>` (tamaño con `className`, `aria-*`), más `filled` (la versión rellena, si
 * el ícono la tiene: la pantalla activa del menú, la estrella marcada) y `bold` (un poco más grueso, para las marcas
 * de «hecho» pequeñas).
 */
export type AppIconProps = Omit<SVGProps<SVGSVGElement>, "ref"> & RefAttributes<SVGSVGElement> & { filled?: boolean; bold?: boolean };

/** Un ícono como valor (`icon={Clock}`): los de Material y los propios tienen esta forma. */
export type AppIcon = ForwardRefExoticComponent<AppIconProps>;
