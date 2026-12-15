import { Home, Store, Video, type AppIcon } from "@/components/icons";
import type { ServiceMode } from "@/types";

/** Ícono de cada modalidad (en el local, a domicilio, virtual). */
export const MODE_ICONS: Record<ServiceMode, AppIcon> = {
  business: Store,
  home: Home,
  virtual: Video,
};
