import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useMarkLinkShared } from "@/hooks/queries/use-first-steps";
import { publicOrigin } from "@/lib/public-url";
import { getShareWhatsAppUrl } from "@/lib/whatsapp";

/** El mensaje de «Compartir por WhatsApp»: el negocio elige a quién se lo manda. */
const shareMessage = (name: string, url: string) => `Hola, ya puedes reservar tu cita en ${name} cuando quieras, desde aquí: ${url}`;

/** Copiar y compartir la página de reservas (spec 082), igual en Inicio, en «Primeros pasos» y en Configuración. */
export function useShareBooking({ slug, name }: { slug: string; name: string }) {
  const [copied, setCopied] = useState(false);
  const markShared = useMarkLinkShared();
  const url = `${publicOrigin()}/book/${slug}`;

  useEffect(() => {
    if (!copied) return;
    const timeout = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timeout);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Enlace copiado");
      markShared();
    } catch {
      toast.error("No se pudo copiar el enlace");
    }
  };

  return { url, whatsAppUrl: getShareWhatsAppUrl(shareMessage(name, url)), copied, copy, markShared };
}
