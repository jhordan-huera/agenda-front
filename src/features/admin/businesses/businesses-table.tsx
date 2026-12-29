import { ChevronRight } from "@/components/icons";
import { Link, useNavigate } from "react-router";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { AdminBusinessSummary, ISODate } from "@/types";
import { useAdminChartColors } from "../admin-chart-colors";
import { BusinessStatusBadge } from "../business-badges";
import { BusinessMark } from "../business-mark";
import { Sparkline } from "../overview/sparkline";
import { activityLabel } from "../sales-lists";
import { feeText, planText, planUse, recentTotal } from "./businesses";

/** Los negocios en lista (specs 007 y 081, desde tablets): cuánto lo usa cada uno, cuánto llenó de su plan y lo que paga. */
export function BusinessesTable({ rows, today }: { rows: AdminBusinessSummary[]; today: ISODate }) {
  const navigate = useNavigate();
  const { colors } = useAdminChartColors();
  return (
    <div className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="pl-4 text-xs text-muted-foreground">Negocio</TableHead>
            <TableHead className="text-xs text-muted-foreground">Citas en 30 días</TableHead>
            <TableHead className="text-xs text-muted-foreground">Uso de su plan</TableHead>
            <TableHead className="text-xs text-muted-foreground">Mensualidad</TableHead>
            <TableHead className="text-xs text-muted-foreground @max-[52rem]:hidden">Último uso</TableHead>
            <TableHead className="w-8 pr-4">
              <span className="sr-only">Ver la ficha</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => {
            const { business, owner } = row;
            const use = planUse(row);
            const recent = recentTotal(row);
            return (
              <TableRow key={business.id} className="group cursor-pointer" onClick={() => navigate(`/admin/businesses/${business.id}`)}>
                <TableCell className="w-[34%] max-w-0 min-w-52 py-2.5 pl-4">
                  <div className="flex items-center gap-3">
                    <BusinessMark name={business.name} logoUrl={business.logoUrl} className="size-9 rounded-lg text-xs" />
                    <div className="min-w-0">
                      <Link
                        to={`/admin/businesses/${business.id}`}
                        onClick={(event) => event.stopPropagation()}
                        className="block truncate rounded-sm font-semibold outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        {business.name}
                      </Link>
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span className="truncate">
                          {planText(row, today)}
                          {` · ${owner?.name ?? "Sin propietario"}`}
                        </span>
                        {business.status !== "active" && <BusinessStatusBadge status={business.status} />}
                      </p>
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  {recent !== null && (
                    <div className="flex items-center gap-3">
                      <Sparkline values={row.recent!} color={colors.series} fill={colors.soft} className="h-7 w-24 @[60rem]:w-32" />
                      <span className="w-8 text-right font-semibold tabular-nums">{recent}</span>
                    </div>
                  )}
                </TableCell>
                <TableCell>
                  <div className="w-32 @[60rem]:w-40">
                    {use.share !== null && (
                      <span aria-hidden className="mb-1.5 block h-1.5 overflow-hidden rounded-full bg-muted">
                        <span className={cn("block h-full rounded-full", use.near ? "bg-amber-500" : "bg-primary")} style={{ width: `${use.share * 100}%` }} />
                      </span>
                    )}
                    <span className="text-xs text-muted-foreground tabular-nums">{use.text}</span>
                  </div>
                </TableCell>
                <TableCell className={cn("tabular-nums", row.monthlyFee ? "font-semibold" : "text-muted-foreground")}>{feeText(row)}</TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground @max-[52rem]:hidden">{activityLabel(row.lastActivityAt, today)}</TableCell>
                <TableCell className="pr-4">
                  <ChevronRight className="size-4 text-muted-foreground group-hover:text-foreground" aria-hidden />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
