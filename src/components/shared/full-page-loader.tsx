import { LogoMark } from "./logo";

/**
 * Pantalla de carga: el logotipo en el centro y tres puntos que laten debajo. index.html muestra
 * la misma mientras llega la app, así no hay salto entre una y otra. `boot-snow` le pone la nieve de fin de
 * año con los estilos de index.html (del 1 de diciembre al 6 de enero). `data-page-loader` le dice a
 * src/app/boot-screen.ts que la página aún no está: la puerta de index.html no se abre mientras esté.
 */
export function FullPageLoader({ label = "Cargando…" }: { label?: string }) {
  return (
    <div className="boot-snow relative flex min-h-screen flex-1 flex-col items-center justify-center gap-5 overflow-hidden bg-background" role="status" data-page-loader>
      <LogoMark className="gap-2.5 text-3xl" markClassName="size-10" />
      <span className="flex items-center gap-1.5" aria-hidden>
        <span className="loading-dot" />
        <span className="loading-dot [animation-delay:0.16s]" />
        <span className="loading-dot [animation-delay:0.32s]" />
      </span>
      <span className="sr-only">{label}</span>
    </div>
  );
}
