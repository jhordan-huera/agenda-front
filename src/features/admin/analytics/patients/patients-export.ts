import type { SheetData } from "write-excel-file/browser";
import type { BusinessPatients } from "@/types";
import { monthLabel } from "../analytics-period";
import { averageOf, rankBusinesses, type PatientsSummary } from "./patients-view";

/** El Excel de «Pacientes e ingresos» (spec 084): lo que se está viendo, en tres hojas. Sólo cifras, como la página. */

const MONEY = "#,##0.00";
const header = (titles: string[]) => titles.map((value) => ({ value, fontWeight: "bold" as const }));
const text = (value: string) => ({ value, type: String });
const count = (value: number) => ({ value, type: Number });
const money = (value: number | null) => (value === null ? null : { value, type: Number, format: MONEY });
const columns = (...widths: number[]) => widths.map((width) => ({ width }));

export function patientsSheets(businesses: BusinessPatients[], summary: PatientsSummary): { sheet: string; data: SheetData; columns: { width: number }[] }[] {
  return [
    {
      sheet: "Negocios",
      columns: columns(34, 10, 14, 14, 14, 14, 16, 12, 12, 16, 14, 12),
      data: [
        header(["Negocio", "Moneda", "Ganado", "Por cita", "Citas atendidas", "Registrados", "Pacientes atendidos", "Han vuelto", "Online", "Con próxima cita", "No asistieron", "Canceladas"]),
        ...rankBusinesses(businesses).map(({ name, currency, figures, registered, upcoming }) => [
          text(name),
          text(currency),
          money(figures?.revenue ?? 0),
          money(figures && averageOf(figures)),
          count(figures?.completed ?? 0),
          count(registered),
          count(figures?.attended ?? 0),
          count(figures?.returned ?? 0),
          count(figures?.online ?? 0),
          count(upcoming),
          count(figures?.noShow ?? 0),
          count(figures?.cancelled ?? 0),
        ]),
      ],
    },
    {
      sheet: "Meses",
      columns: columns(20, 14, 18, 16, 18, 16, 14, 14),
      data: [
        header(["Mes", "Nuevos", "Total registrados", "Por primera vez", "Ya habían venido", "Citas atendidas", `Ganado (${summary.currency})`, "Por cita"]),
        ...summary.months.map((row) => [
          text(monthLabel(row.month)),
          count(row.registered),
          count(row.totalRegistered),
          count(row.firstTime),
          count(row.returning),
          count(row.completed),
          money(row.revenue),
          money(averageOf(row)),
        ]),
      ],
    },
    {
      sheet: "Servicios",
      columns: columns(44, 16, 16, 14),
      data: [
        header(["Servicio", "Citas atendidas", `Ganado (${summary.currency})`, "Por cita"]),
        ...summary.services.map((row) => [text(row.name), count(row.completed), money(row.revenue), money(averageOf(row))]),
      ],
    },
  ];
}

/** El escritor de Excel se descarga sólo al tocar el botón. */
export async function patientsFile(businesses: BusinessPatients[], summary: PatientsSummary): Promise<Blob> {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  return writeXlsxFile(patientsSheets(businesses, summary).map((sheet) => ({ ...sheet, stickyRowsCount: 1 }))).toBlob();
}
