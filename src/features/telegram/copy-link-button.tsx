import { Check, Copy } from "@/components/icons";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/** «Copiar el enlace», para enviárselo a otro aparato o a la persona de la ficha. */
export function CopyLinkButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timeout = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timeout);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      toast.error("No se pudo copiar el enlace");
    }
  };

  return (
    <Button type="button" variant="outline" onClick={copy}>
      {copied ? <Check aria-hidden /> : <Copy aria-hidden />} {copied ? "Copiado" : "Copiar el enlace"}
    </Button>
  );
}
