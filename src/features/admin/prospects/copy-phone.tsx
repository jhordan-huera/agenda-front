import { toast } from "sonner";
import { Copy } from "@/components/icons";
import { cn } from "@/lib/utils";
import { phoneInWhatsApp, type Prospect } from "./prospects";

/** El celular, que se copia al tocarlo como sale en WhatsApp, para buscarlo ahí: el nombre puede ser otro. */
export function CopyPhone({ prospect, className }: { prospect: Pick<Prospect, "name" | "phone">; className?: string }) {
  if (!prospect.phone) return <span className={cn("text-sm text-muted-foreground", className)}>Sin celular</span>;
  const copy = async () => {
    const text = phoneInWhatsApp(prospect.phone);
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`Copiado: ${text}`);
    } catch {
      toast.error("No se pudo copiar");
    }
  };
  return (
    <button
      type="button"
      title="Copiar para buscarlo en WhatsApp"
      aria-label={`Copiar el celular de ${prospect.name}: ${prospect.phone}`}
      onClick={() => void copy()}
      className={cn(
        "-mx-1.5 inline-flex min-h-9 w-fit cursor-pointer items-center gap-1.5 rounded-md px-1.5 text-left text-sm tabular-nums outline-none hover:bg-muted hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/50 md:min-h-8",
        className,
      )}
    >
      {prospect.phone}
      <Copy className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
    </button>
  );
}
