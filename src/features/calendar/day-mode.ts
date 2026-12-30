import { useStoredChoice } from "@/hooks/use-stored-choice";

/** Cómo se ve un día en el celular (spec 083): en tarjetas o en la rejilla de las horas, donde se arrastran las citas. */
export type DayMode = "tarjetas" | "horas";

export const useDayMode = () => useStoredChoice<DayMode>("agenda360.vista.dia", ["tarjetas", "horas"], "tarjetas");
