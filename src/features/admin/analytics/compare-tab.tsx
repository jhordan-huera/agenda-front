import { ArrowDownWideNarrow, ArrowUpNarrowWide, Download, Search, X } from "@/components/icons";
import { useId, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PLANS, getPlan } from "@/lib/constants/plans";
import { downloadCsv } from "@/lib/csv";
import { normalizeSearch, plural } from "@/lib/format";
import type { AnalyticsSnapshot, BusinessAnalytics, ISODate, PlanId } from "@/types";
import { FilterSelect } from "../filter-select";
import { categoryOf } from "./analytics-format";
import { monthLabel } from "./analytics-period";
import { compareTotals } from "./analytics-view";
import { BusinessAnalyticsSheet } from "./business-analytics-sheet";
import {
  columnsFor,
  CSV_METRICS,
  DEFAULT_METRIC,
  groupsFor,
  isMetricKey,
  metricOf,
  metricsFor,
  rankRows,
  type CompareContext,
  type Direction,
  type MetricKey,
} from "./compare-metrics";
import { CompareTable } from "./compare-table";

type PlanFilter = PlanId | "all";
/** El tipo elegido: su id, «Sin tipo» (none) o todos. */
type TypeFilter = string;
const ALL_TYPES = "all";
const NO_TYPE = "none";

const typeKey = (business: BusinessAnalytics) => business.category.id ?? NO_TYPE;

/** Un orden pedido desde fuera (la franja de cifras): `id` cambia en cada toque, aunque se repita la cifra. */
export interface SortRequest {
  metric: MetricKey;
  direction: Direction;
  id: number;
}

/**
 * Pestaña «Comparar» (spec 016; una sola tabla, spec 066): la barra de herramientas en una fila (buscar, tipo, plan,
 * «Ordenar por» y CSV) y la tabla de negocios con sus cifras principales. Se ordena por la cifra elegida o tocando el
 * título de una columna; la cifra va en la dirección (`?cifra=`) para poder compartirla. El CSV lleva todas las cifras,
 * sea cual sea la elegida. Tocar un negocio abre su detalle. Sólo salen los negocios activos: los suspendidos no están
 * en la analítica (2026-11-10).
 */
export function CompareTab({ snapshot, today, sortRequest }: { snapshot: AnalyticsSnapshot; today: ISODate; sortRequest?: SortRequest | null }) {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [type, setType] = useState<TypeFilter>(ALL_TYPES);
  const [plan, setPlan] = useState<PlanFilter>("all");
  const [order, setOrder] = useState<{ metric: MetricKey; direction: Direction }>(() => {
    const requested = params.get("cifra");
    return { metric: isMetricKey(requested) ? requested : DEFAULT_METRIC, direction: "desc" };
  });
  const [selected, setSelected] = useState<{ id: string; open: boolean } | null>(null);
  // La fila que abrió el panel: al cerrarlo, el foco vuelve a ella.
  const opener = useRef<HTMLElement | null>(null);
  const labelId = useId();

  const ctx = useMemo<CompareContext>(() => ({ category: (business) => categoryOf(snapshot, business), today }), [snapshot, today]);
  // Una foto de antes del 2026-11-10 todavía puede traer suspendidos: no salen.
  const all = useMemo(() => snapshot.businesses.filter((business) => business.status === "active"), [snapshot]);
  const types = useMemo(() => {
    const seen = new Map<string, string>();
    for (const business of all) seen.set(typeKey(business), business.category.name);
    return [...seen.entries()].sort((a, b) => (a[0] === NO_TYPE ? 1 : b[0] === NO_TYPE ? -1 : a[1].localeCompare(b[1], "es")));
  }, [all]);

  const term = normalizeSearch(search.trim());
  const matchesSearch = (business: BusinessAnalytics) => !term || normalizeSearch(business.name).includes(term);
  const matchesType = (business: BusinessAnalytics) => type === ALL_TYPES || typeKey(business) === type;
  const matchesPlan = (business: BusinessAnalytics, value: PlanFilter) => value === "all" || business.plan === value;
  // Cada número cuenta con la búsqueda y el tipo: lo que quedaría al tocarlo.
  const searched = all.filter((business) => matchesSearch(business) && matchesType(business));
  const typeCount = (value: TypeFilter) =>
    all.filter((business) => matchesSearch(business) && matchesPlan(business, plan) && (value === ALL_TYPES || typeKey(business) === value)).length;
  const planCount = (value: PlanFilter) => searched.filter((business) => matchesPlan(business, value)).length;
  const visible = searched.filter((business) => matchesPlan(business, plan));
  // Con un mes no salen las cifras de hoy: si la tabla estaba ordenada por una de ellas, pasa a «Citas».
  const monthMode = Boolean(snapshot.month);
  const chosen = metricOf(order.metric);
  const metric = monthMode && chosen.nowOnly ? metricOf(DEFAULT_METRIC) : chosen;
  const direction = metric === chosen ? order.direction : "desc";
  const rows = rankRows(visible, metric, direction, ctx);
  const csvMetrics = CSV_METRICS.filter((key) => !monthMode || !metricOf(key).nowOnly);
  const period = snapshot.month
    ? `${monthLabel(snapshot.month.month)}${snapshot.month.partial ? ", hasta hoy" : ""}`
    : `últimos ${snapshot.periodDays} días`;
  const selectedBusiness = selected ? (all.find((business) => business.id === selected.id) ?? null) : null;

  const rememberMetric = (value: MetricKey) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set("cifra", value);
        return next;
      },
      { replace: true },
    );
  /** Otra cifra en «Ordenar por»: de mayor a menor. */
  const changeMetric = (value: string) => {
    if (!isMetricKey(value)) return;
    setOrder({ metric: value, direction: "desc" });
    rememberMetric(value);
  };
  /** Un título de columna: la misma cifra invierte el orden; otra, de mayor a menor. */
  const sortBy = (value: MetricKey) => {
    if (value !== metric.key) return changeMetric(value);
    setOrder({ metric: value, direction: direction === "desc" ? "asc" : "desc" });
    rememberMetric(value);
  };
  const toggleDirection = () => setOrder({ metric: metric.key, direction: direction === "desc" ? "asc" : "desc" });
  const clear = () => {
    setSearch("");
    setType(ALL_TYPES);
    setPlan("all");
  };

  // Desde la franja («Sin cerrar», «Salud»): la cifra y su orden. Un pedido nuevo (otro `id`) se aplica una vez, al
  // dibujar; la dirección (`?cifra=`) la cambia la página al tocar la franja.
  const [appliedRequest, setAppliedRequest] = useState(sortRequest?.id);
  if (sortRequest && sortRequest.id !== appliedRequest) {
    setAppliedRequest(sortRequest.id);
    setOrder({ metric: sortRequest.metric, direction: sortRequest.direction });
  }

  const exportCsv = () =>
    downloadCsv(
      [
        ["Negocio", "Tipo", "Plan", ...csvMetrics.map((key) => metricOf(key).label)],
        ...rows.map((business) => [
          business.name,
          business.category.name,
          getPlan(business.plan).name,
          ...csvMetrics.map((key) => metricOf(key).text(business, ctx)),
        ]),
      ],
      snapshot.month ? `analitica-${snapshot.month.month}.csv` : `analitica-${snapshot.periodDays}-dias-${snapshot.to}.csv`,
    );

  return (
    <Card className="gap-0 py-0">
      <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3">
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Buscar negocios"
            placeholder="Buscar negocio…"
            className="h-9 bg-background pl-9 text-ellipsis"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <FilterSelect
          label="Tipo"
          none={ALL_TYPES}
          value={type}
          onChange={setType}
          className="w-full sm:w-40"
          options={[{ value: ALL_TYPES, label: "Todos los tipos", count: typeCount(ALL_TYPES) }, ...types.map(([id, name]) => ({ value: id, label: name, count: typeCount(id) }))]}
        />
        <FilterSelect
          label="Plan"
          none="all"
          value={plan}
          onChange={setPlan}
          className="w-full sm:w-40"
          options={[
            { value: "all", label: "Todos los planes", count: planCount("all") },
            ...PLANS.map((option) => ({ value: option.id, label: option.name, count: planCount(option.id) })),
          ]}
        />
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <span id={labelId} className="shrink-0 text-sm text-muted-foreground">
            Ordenar por
          </span>
          <Select value={metric.key} onValueChange={changeMetric}>
            <SelectTrigger aria-labelledby={labelId} className="min-w-0 flex-1 bg-background sm:w-48 sm:flex-none">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              {groupsFor(monthMode).map((group) => (
                <SelectGroup key={group}>
                  <SelectLabel>{group}</SelectLabel>
                  {metricsFor(monthMode)
                    .filter((candidate) => candidate.group === group)
                    .map((candidate) => (
                      <SelectItem key={candidate.key} value={candidate.key}>
                        {candidate.label}
                      </SelectItem>
                    ))}
                </SelectGroup>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" size="icon" onClick={toggleDirection} title={direction === "desc" ? "Mayor primero" : "Menor primero"} className="shrink-0">
            {direction === "desc" ? <ArrowDownWideNarrow /> : <ArrowUpNarrowWide />}
            <span className="sr-only">
              {direction === "desc" ? "Mayor primero" : "Menor primero"}. Cambiar a {direction === "desc" ? "menor" : "mayor"} primero
            </span>
          </Button>
        </div>
        <Button variant="outline" onClick={exportCsv} disabled={rows.length === 0} className="sm:ml-auto">
          <Download /> Exportar CSV
        </Button>
      </div>

      <p className="flex flex-wrap items-center gap-x-1.5 border-b bg-muted/30 px-4 py-2 text-xs text-muted-foreground">
        {metric.worse && (
          <span className="inline-flex h-4 items-center rounded-full bg-amber-50 px-1.5 text-[0.6875rem] font-semibold text-amber-800 ring-1 ring-amber-600/25 ring-inset dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/40">
            Mayor es peor
          </span>
        )}
        {metric.label}: {metric.hint.charAt(0).toLowerCase()}
        {metric.hint.slice(1)}.
      </p>

      {rows.length === 0 ? (
        <EmptyState
          icon={Search}
          title="Ningún negocio coincide"
          description="No hay negocios con esa búsqueda o esos filtros."
          className="border-0"
          action={
            <Button variant="outline" onClick={clear}>
              <X /> Quitar filtros
            </Button>
          }
        />
      ) : (
        <CompareTable
          rows={rows}
          metric={metric}
          direction={direction}
          ctx={ctx}
          columns={columnsFor(monthMode)}
          totals={compareTotals(rows, all)}
          onSort={sortBy}
          onOpen={(business, row) => {
            opener.current = row;
            setSelected({ id: business.id, open: true });
          }}
        />
      )}

      <p className="border-t px-4 py-2.5 text-xs text-muted-foreground">
        {plural(rows.length, "negocio", "negocios")}: toca uno para ver su detalle.
        {rows.some((business) => business.fewData) && " «Pocos datos»: menos de 10 citas en el periodo; no cuentan para su tipo y, al ordenar por una tasa, van al final."}
      </p>

      <BusinessAnalyticsSheet
        business={selectedBusiness}
        ctx={ctx}
        period={period}
        monthMode={monthMode}
        open={Boolean(selected?.open)}
        onOpenChange={(open) => setSelected((current) => (current ? { ...current, open } : null))}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (opener.current?.isConnected) opener.current.focus();
        }}
      />
    </Card>
  );
}
