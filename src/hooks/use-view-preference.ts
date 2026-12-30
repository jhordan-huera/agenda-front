import { useStoredChoice } from "./use-stored-choice";

/** Cómo se ve una lista: en tarjetas o en filas. */
export type ListView = "tarjetas" | "lista";

const VIEWS = ["tarjetas", "lista"] as const;

/** Cada página recuerda la suya. Las del negocio empiezan en tarjetas (spec 083); las de /admin, en lista: comparan de un vistazo (spec 081). */
const SCREENS = {
  negocios: { key: "agenda360.admin.vista.negocios", initial: "lista" },
  usuarios: { key: "agenda360.admin.vista.usuarios", initial: "lista" },
  clientes: { key: "agenda360.vista.clientes", initial: "tarjetas" },
  servicios: { key: "agenda360.vista.servicios", initial: "tarjetas" },
  profesionales: { key: "agenda360.vista.profesionales", initial: "tarjetas" },
} as const satisfies Record<string, { key: string; initial: ListView }>;

export type ListScreen = keyof typeof SCREENS;

/** Tarjetas o lista, según lo que se eligió en este navegador. */
export const useViewPreference = (screen: ListScreen) => useStoredChoice<ListView>(SCREENS[screen].key, VIEWS, SCREENS[screen].initial);
