import { cn } from "@/lib/utils";

export interface SplitPart {
  key: string;
  label: string;
  value: number;
  /** Su cifra, ya con su forma. */
  text: string;
  color: string;
}

/** Una barra partida con su leyenda (spec 081): cada parte con su nombre y su cifra. Las que van en cero no se dibujan. */
export function SplitBar({ parts, className }: { parts: SplitPart[]; className?: string }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  return (
    <div className={className}>
      <div aria-hidden className="flex h-6 gap-0.5 overflow-hidden rounded-md bg-muted">
        {parts
          .filter((part) => part.value > 0)
          .map((part) => (
            <span key={part.key} className="panel-grow-x min-w-1" style={{ width: `${(part.value / total) * 100}%`, backgroundColor: part.color }} />
          ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[0.8125rem]">
        {parts.map((part) => (
          <li key={part.key} className={cn("inline-flex min-w-0 items-baseline gap-1.5", part.value === 0 && "text-muted-foreground")}>
            <span aria-hidden className="size-2.5 shrink-0 translate-y-px rounded-[3px]" style={{ backgroundColor: part.color }} />
            <span className="min-w-0 truncate">{part.label}</span>
            <span className="font-bold tabular-nums">{part.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
