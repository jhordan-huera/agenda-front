import { forwardRef, type ReactNode } from "react";
import type { AppIcon } from "./types";

/**
 * Los logos de las redes de «Síguenos» (spec 052), que Material Symbols no tiene: dibujados con línea de 2 en la
 * cuadrícula de 24, para que pesen como los de Material. Tienen las mismas props que los demás íconos.
 */
function brandIcon(name: string, children: ReactNode): AppIcon {
  const Icon: AppIcon = forwardRef(({ filled: _filled, bold: _bold, ...props }, ref) => (
    <svg
      ref={ref}
      width={24}
      height={24}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={props["aria-label"] === undefined ? true : undefined}
      {...props}
    >
      {children}
    </svg>
  ));
  Icon.displayName = name;
  return Icon;
}

export const Facebook = brandIcon(
  "Facebook",
  <path d="M17 2H14C12.6739 2 11.4021 2.52678 10.4645 3.46447C9.52678 4.40215 9 5.67392 9 7V10H6V14H9V22H13V14H16L17 10H13V7C13 6.73478 13.1054 6.48043 13.2929 6.29289C13.4804 6.10536 13.7348 6 14 6H17V2Z" />,
);

export const Instagram = brandIcon(
  "Instagram",
  <>
    <path d="M12 16C14.2091 16 16 14.2091 16 12C16 9.79086 14.2091 8 12 8C9.79086 8 8 9.79086 8 12C8 14.2091 9.79086 16 12 16Z" />
    <path d="M3 16V8C3 5.23858 5.23858 3 8 3H16C18.7614 3 21 5.23858 21 8V16C21 18.7614 18.7614 21 16 21H8C5.23858 21 3 18.7614 3 16Z" />
    <path d="M17.5 6.51L17.51 6.49889" />
  </>,
);

export const Tiktok = brandIcon(
  "Tiktok",
  <>
    <path d="M21 8V16C21 18.7614 18.7614 21 16 21H8C5.23858 21 3 18.7614 3 16V8C3 5.23858 5.23858 3 8 3H16C18.7614 3 21 5.23858 21 8Z" />
    <path d="M10 12C8.34315 12 7 13.3431 7 15C7 16.6569 8.34315 18 10 18C11.6569 18 13 16.6569 13 15V6C13.3333 7 14.6 9 17 9" />
  </>,
);
