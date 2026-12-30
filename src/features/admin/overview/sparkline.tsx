import { cn } from "@/lib/utils";

/**
 * La forma de una cifra en el tiempo, sin ejes: la cifra y su cambio van escritos al lado, así que para los lectores de pantalla no
 * existe. `color` y `fill`, de la paleta del panel. Al aparecer se dibuja de izquierda a derecha.
 */
export function Sparkline({ values, color, fill, className }: { values: number[]; color: string; fill: string; className?: string }) {
  if (values.length < 2) return <span className={cn("block", className)} aria-hidden />;
  const max = Math.max(...values, 1);
  const x = (index: number) => (index / (values.length - 1)) * 100;
  // De 3 a 29 de 32: la línea no toca los bordes.
  const y = (value: number) => 29 - (Math.max(value, 0) / max) * 26;
  const line = values.map((value, index) => `${index ? "L" : "M"}${x(index).toFixed(2)} ${y(value).toFixed(2)}`).join("");
  return (
    <span className={cn("block", className)} aria-hidden>
      <span className="panel-draw relative mr-1.5 block h-full">
        <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="size-full overflow-visible">
          <path d={`${line}L100 32L0 32Z`} fill={fill} fillOpacity={0.35} />
          <path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        <span
          className="absolute size-2 -translate-y-1/2 translate-x-1/2 rounded-full ring-2 ring-card"
          style={{ right: 0, top: `${(y(values.at(-1)!) / 32) * 100}%`, backgroundColor: color }}
        />
      </span>
    </span>
  );
}
