import type { ForwardRefExoticComponent, RefAttributes, SVGProps } from "react";

/** Las props de un ícono: las de un `<svg>` (tamaño con `className`, `strokeWidth`, `aria-*`). */
export type AppIconProps = Omit<SVGProps<SVGSVGElement>, "ref"> & RefAttributes<SVGSVGElement>;

/** Un ícono como valor (`icon={Clock}`): los de Iconoir y los propios tienen esta forma. */
export type AppIcon = ForwardRefExoticComponent<AppIconProps>;
