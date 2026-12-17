import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { AnalyticsSnapshot } from "@/types";
import { typeRows } from "./analytics-view";
import { CategoryShareChart } from "./charts/category-share-chart";
import { DemandChart } from "./charts/demand-chart";
import { TypesTable } from "./types-table";

/**
 * Pestaña «Por tipo de negocio» (spec 016; en una tabla, spec 066): arriba, «Citas por tipo» y «Demanda» con la misma
 * altura; debajo, una fila por tipo con su valor típico (la mediana de sus negocios activos con 10 citas o más) o
 * «Pocos datos», que se abre para ver todo lo del tipo. Cada negocio frente a su tipo se ve en «Comparar» y en su ficha.
 */
export function TypesTab({ snapshot }: { snapshot: AnalyticsSnapshot }) {
  if (snapshot.categories.length === 0) {
    return <p className="rounded-xl border border-dashed bg-background px-4 py-8 text-center text-sm text-muted-foreground">Aún no hay negocios activos.</p>;
  }
  const rows = typeRows(snapshot);
  const fewData = rows.some((row) => row.category.fewData);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[2fr_3fr]">
        <CategoryShareChart snapshot={snapshot} />
        <DemandChart categories={snapshot.categories} />
      </div>
      <Card className="gap-0 pb-0">
        <CardHeader className="border-b">
          <CardTitle>Cada tipo de negocio</CardTitle>
          <CardDescription>
            Valor típico: la mediana de sus negocios con 10 citas o más{fewData ? "; «Pocos datos» hasta tener 3" : ""}. Toca un tipo para ver su detalle.
          </CardDescription>
        </CardHeader>
        <TypesTable rows={rows} />
      </Card>
    </div>
  );
}
