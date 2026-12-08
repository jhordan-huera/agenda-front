import { useEffect } from "react";
import { usePlotArea, useXAxisInverseDataSnapScale, useYAxisInverseDataSnapScale } from "recharts";
import type { ChartPick } from "./use-chart-pick";

/**
 * Dentro de una gráfica: le pasa a `register` cómo convertir un punto en el dato de su eje de categorías (`x`: los
 * meses abajo; `y`: los negocios a la izquierda). Así tocar elige lo que está bajo el dedo, sin depender de que la
 * ayuda ya esté en ese dato: en el celular un toque no «pasa por encima» antes (spec 057).
 */
export function PickLayer({ register, axis = "x" }: { register: (pick: ChartPick) => void; axis?: "x" | "y" }) {
  const invertX = useXAxisInverseDataSnapScale();
  const invertY = useYAxisInverseDataSnapScale();
  const plot = usePlotArea();
  useEffect(() => {
    register((x, y) => {
      if (!plot) return undefined;
      // A lo ancho (o a lo alto) de la zona de las barras, también sobre el nombre del eje.
      if (axis === "x") return x >= plot.x && x <= plot.x + plot.width ? invertX?.(x) : undefined;
      return y >= plot.y && y <= plot.y + plot.height ? invertY?.(y) : undefined;
    });
  }, [register, axis, plot, invertX, invertY]);
  return null;
}
