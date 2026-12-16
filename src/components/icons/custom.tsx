import { DataTransferBoth, IconoirContext } from "iconoir-react";
import { forwardRef, useContext, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { AppIcon, AppIconProps } from "./types";

/**
 * Los íconos que Iconoir no tiene, dibujados con su estilo: cuadrícula de 24, trazo 1.5 (el del proveedor o el
 * del ícono) y puntas redondeadas. Se comportan como los suyos: el mismo tamaño por defecto y las mismas props.
 */
const IconSvg = forwardRef<SVGSVGElement, AppIconProps & { children: ReactNode }>(({ children, ...props }, ref) => {
  const context = useContext(IconoirContext);
  return (
    <svg
      width="1.5em"
      height="1.5em"
      strokeWidth={1.5}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      color="currentColor"
      ref={ref}
      {...context}
      {...props}
    >
      <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </g>
    </svg>
  );
});

/** El calendario de Iconoir con el hueco abajo a la derecha (como CalendarXmark), para poner algo en esa esquina. */
const calendarWithCorner = (
  <>
    <path d="M13 21H5C3.89543 21 3 20.1046 3 19V10H21V13M15 4V2M15 4V6M15 4H10.5" />
    <path d="M3 10V6C3 4.89543 3.89543 4 5 4H7" />
    <path d="M7 2V6" />
    <path d="M21 10V6C21 4.89543 20.1046 4 19 4H18.5" />
  </>
);

/** «Cargando»: tres cuartos de círculo, para girar con `animate-spin`. */
export const Spinner: AppIcon = forwardRef((props, ref) => (
  <IconSvg ref={ref} {...props}>
    <path d="M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3" />
  </IconSvg>
));
Spinner.displayName = "Spinner";

/** Calendario con reloj: «Sin cerrar», «Última actividad», recordatorios de control, lista de espera. */
export const CalendarClock: AppIcon = forwardRef((props, ref) => (
  <IconSvg ref={ref} {...props}>
    {calendarWithCorner}
    <circle cx="18" cy="18" r="4" />
    <path d="M18 16.5V18L19 19" />
  </IconSvg>
));
CalendarClock.displayName = "CalendarClock";

/** Calendario bloqueado (vacaciones, feriados): la señal de prohibido en la esquina. La X ya es «cancelada». */
export const CalendarOff: AppIcon = forwardRef((props, ref) => (
  <IconSvg ref={ref} {...props}>
    {calendarWithCorner}
    <circle cx="18" cy="18" r="4" />
    <path d="M15.2 20.8L20.8 15.2" />
  </IconSvg>
));
CalendarOff.displayName = "CalendarOff";

/** Estetoscopio: el profesional, su categoría y el sello. */
export const Stethoscope: AppIcon = forwardRef((props, ref) => (
  <IconSvg ref={ref} {...props}>
    <path d="M7 2.5H5.5C4.67157 2.5 4 3.17157 4 4V9C4 12.3137 6.68629 15 10 15C13.3137 15 16 12.3137 16 9V4C16 3.17157 15.3284 2.5 14.5 2.5H13" />
    <path d="M10 15V17C10 19.7614 12.2386 22 15 22C17.7614 22 20 19.7614 20 17V14" />
    <circle cx="20" cy="12" r="2" />
  </IconSvg>
));
Stethoscope.displayName = "Stethoscope";

/** Campana de recepción: el menú «Servicios» (la campana de siempre es la de los avisos). */
export const ConciergeBell: AppIcon = forwardRef((props, ref) => (
  <IconSvg ref={ref} {...props}>
    <path d="M20 16C20 11.5817 16.4183 8 12 8C7.58172 8 4 11.5817 4 16" />
    <path d="M2.6 16H21.4C21.7314 16 22 16.2686 22 16.6V18.4C22 18.7314 21.7314 19 21.4 19H2.6C2.26863 19 2 18.7314 2 18.4V16.6C2 16.2686 2.26863 16 2.6 16Z" />
    <path d="M12 8V5M10 5H14" />
  </IconSvg>
));
ConciergeBell.displayName = "ConciergeBell";

/** Huella: la categoría de veterinarias y el sello «Huella». */
export const PawPrint: AppIcon = forwardRef((props, ref) => (
  <IconSvg ref={ref} {...props}>
    <path d="M12 13.5C9.5 13.5 7 16.3 7 18.5C7 20 8.2 20.8 9.5 20.5C10.5 20.25 11.2 20 12 20C12.8 20 13.5 20.25 14.5 20.5C15.8 20.8 17 20 17 18.5C17 16.3 14.5 13.5 12 13.5Z" />
    <circle cx="4.75" cy="11.5" r="1.75" />
    <circle cx="9" cy="6.5" r="1.75" />
    <circle cx="15" cy="6.5" r="1.75" />
    <circle cx="19.25" cy="11.5" r="1.75" />
  </IconSvg>
));
PawPrint.displayName = "PawPrint";

/** Carné: la cédula. */
export const IdCard: AppIcon = forwardRef((props, ref) => (
  <IconSvg ref={ref} {...props}>
    <path d="M20 19H4C2.89543 19 2 18.1046 2 17V7C2 5.89543 2.89543 5 4 5H20C21.1046 5 22 5.89543 22 7V17C22 18.1046 21.1046 19 20 19Z" />
    <circle cx="8" cy="10.5" r="2" />
    <path d="M5 16C5 14.6193 6.34315 13.5 8 13.5C9.65685 13.5 11 14.6193 11 16" />
    <path d="M14 10H19M14 14H17" />
  </IconSvg>
));
IdCard.displayName = "IdCard";

/** El diente del sello (spec 052). */
export const Tooth: AppIcon = forwardRef((props, ref) => (
  <IconSvg ref={ref} {...props}>
    <path d="M7 3c-2.2 0-4 1.8-4 4.2 0 2.3.9 3.6 1.6 5.5.6 1.7.7 3.9 1.5 6.1.4 1.1 1.8 1.3 2.3.1.7-1.6 1-3.9 2.6-3.9s1.9 2.3 2.6 3.9c.5 1.2 1.9 1 2.3-.1.8-2.2.9-4.4 1.5-6.1.7-1.9 1.6-3.2 1.6-5.5C21 4.8 19.2 3 17 3c-1.8 0-2.7 1-5 1S8.8 3 7 3z" />
  </IconSvg>
));
Tooth.displayName = "Tooth";

/** «Mover a…»: las flechas de Iconoir, de lado. */
export const ArrowRightLeft = forwardRef<SVGSVGElement, AppIconProps>(({ className, ...props }, ref) => (
  <DataTransferBoth ref={ref} className={cn("rotate-90", className)} {...props} />
));
ArrowRightLeft.displayName = "ArrowRightLeft";
