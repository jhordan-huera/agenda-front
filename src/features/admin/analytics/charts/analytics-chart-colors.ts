import { useContext } from "react";
import { BrandPaletteContext } from "@/features/branding/brand-palette-context";
import { useThemeMode } from "@/features/theme/use-theme-mode";
import { DEFAULT_BRAND_COLORS, lightnessSteps, resolveBrandPalette } from "@/lib/brand-theme";
import { useAdminChartColors } from "../../admin-chart-colors";
import { HEALTH_COLORS } from "./health-colors";

/**
 * Los colores de las gráficas de la analítica (spec 057), en una sola gama: la serie del panel (la que eligió el
 * super admin, spec 007, o la de Agenda360), sus tonos para las partes de un pastel y el gris `previous` para «Otros»
 * y el periodo anterior. Valores concretos, no variables CSS: Recharts los escribe como atributos SVG.
 */

const AGENDA360 = resolveBrandPalette(DEFAULT_BRAND_COLORS);

/** Los colores de useAdminChartColors, los tonos para los pasteles (`steps`) y los de la salud, en el modo de la pantalla. */
export function useAnalyticsChartColors() {
  const { resolved } = useThemeMode();
  const palettes = useContext(BrandPaletteContext);
  const { colors, axisTick } = useAdminChartColors();
  const paper = (palettes ?? AGENDA360)[resolved].paper;
  return {
    colors,
    axisTick,
    /** `n` tonos de la serie, con 2:1 o más sobre la tarjeta y distintos entre vecinos (validados con la guía dataviz). */
    steps: (n: number) => lightnessSteps(colors.series, paper, Math.max(1, n)),
    health: HEALTH_COLORS[resolved],
  };
}
