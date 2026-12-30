import { LayoutGrid, List } from "@/components/icons";
import type { ListView } from "@/hooks/use-view-preference";
import { cn } from "@/lib/utils";

const OPTIONS: { value: ListView; label: string; icon: typeof List }[] = [
  { value: "tarjetas", label: "Tarjetas", icon: LayoutGrid },
  { value: "lista", label: "Lista", icon: List },
];

/** Tarjetas o lista (specs 007 y 083). En el celular, sólo los íconos. */
export function ViewToggle({ value, onChange, className }: { value: ListView; onChange: (view: ListView) => void; className?: string }) {
  return (
    <div role="radiogroup" aria-label="Cómo ver la lista" className={cn("inline-flex h-9 shrink-0 items-center rounded-lg border bg-background p-0.5", className)}>
      {OPTIONS.map(({ value: option, label, icon: Icon }) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={value === option}
          title={label}
          onClick={() => onChange(option)}
          onKeyDown={(event) => {
            if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
              event.preventDefault();
              onChange(option === "tarjetas" ? "lista" : "tarjetas");
              (event.currentTarget.parentElement?.querySelector(`[aria-checked="false"]`) as HTMLElement | null)?.focus();
            }
          }}
          tabIndex={value === option ? 0 : -1}
          className={cn(
            "inline-flex h-full items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
            value === option && "bg-accent text-ink hover:text-ink",
          )}
        >
          <Icon className="size-4" aria-hidden /> <span className="max-md:sr-only">{label}</span>
        </button>
      ))}
    </div>
  );
}
