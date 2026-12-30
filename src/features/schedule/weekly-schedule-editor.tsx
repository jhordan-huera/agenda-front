import { useState } from "react";
import { ChevronDown, Copy, Plus, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { WEEK_DAYS } from "@/lib/constants/business";
import { cn } from "@/lib/utils";
import type { ScheduleDayInput } from "@/lib/validations/schedule";
import type { TimeRange } from "@/types";
import { summarizeDay } from "./schedule-summary";
import { suggestNextInterval } from "./schedule-utils";

/** En el celular las dos horas se reparten la fila y va sin el reloj: tocar la hora abre el selector igual. */
const TIME_INPUT = "w-32 shrink-0 max-sm:w-auto max-sm:min-w-0 max-sm:flex-1 max-sm:shrink max-sm:px-1.5 max-sm:[&::-webkit-calendar-picker-indicator]:hidden";

interface WeeklyScheduleEditorProps {
  value: ScheduleDayInput[];
  onChange: (value: ScheduleDayInput[]) => void;
  errors?: Record<number, string>;
}

/**
 * La semana en siete líneas (spec 083): cada día con sus horas escritas; al tocarlo se abre para cambiarlas. Un día con error, o que se acaba de
 * encender, está abierto.
 */
export function WeeklyScheduleEditor({ value, onChange, errors = {} }: WeeklyScheduleEditorProps) {
  const [openDays, setOpenDays] = useState<ReadonlySet<number>>(() => new Set());
  const setOpen = (dayOfWeek: number, open: boolean) =>
    setOpenDays((current) => {
      const next = new Set(current);
      if (open) next.add(dayOfWeek);
      else next.delete(dayOfWeek);
      return next;
    });

  const updateDay = (dayOfWeek: number, patch: Partial<ScheduleDayInput>) =>
    onChange(value.map((day) => (day.dayOfWeek === dayOfWeek ? { ...day, ...patch } : day)));

  const updateInterval = (day: ScheduleDayInput, index: number, patch: Partial<TimeRange>) =>
    updateDay(day.dayOfWeek, {
      intervals: day.intervals.map((interval, i) => (i === index ? { ...interval, ...patch } : interval)),
    });

  const copyToActiveDays = (source: ScheduleDayInput) =>
    onChange(
      value.map((day) =>
        day.isActive ? { ...day, intervals: source.intervals.map((interval) => ({ ...interval })) } : day,
      ),
    );

  return (
    <div className="divide-y rounded-xl border bg-background">
      {value.map((day) => {
        const { label } = WEEK_DAYS.find((d) => d.value === day.dayOfWeek)!;
        const error = errors[day.dayOfWeek];
        const switchId = `day-${day.dayOfWeek}`;
        const open = day.isActive && (openDays.has(day.dayOfWeek) || Boolean(error));
        const hours = summarizeDay(day);

        return (
          <div key={day.dayOfWeek} className="p-3 sm:px-4">
            <div className="flex min-h-9 items-center gap-3 max-[359px]:flex-wrap max-[359px]:gap-y-1.5">
              <Switch
                id={switchId}
                checked={day.isActive}
                onCheckedChange={(isActive) => {
                  setOpen(day.dayOfWeek, isActive);
                  updateDay(day.dayOfWeek, {
                    isActive,
                    intervals: day.intervals.length ? day.intervals : [{ start: "09:00", end: "17:00" }],
                  });
                }}
              />
              <label htmlFor={switchId} className={cn("w-[5.5rem] shrink-0 text-sm font-medium max-[340px]:w-[4.75rem]", !day.isActive && "text-muted-foreground")}>
                {label}
              </label>
              {day.isActive ? (
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={`${switchId}-hours`}
                  onClick={() => setOpen(day.dayOfWeek, !open)}
                  className="-my-1 flex min-w-0 flex-1 items-center max-[359px]:basis-full justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span className="flex min-w-0 flex-wrap gap-x-4 tabular-nums">
                    <span className="sr-only">{label}: </span>
                    {hours.map((text) => (
                      <span key={text} className="whitespace-nowrap">
                        {text}
                      </span>
                    ))}
                  </span>
                  <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground motion-safe:transition-transform", open && "rotate-180")} aria-hidden />
                </button>
              ) : (
                <p className="px-2 text-sm text-muted-foreground">Cerrado</p>
              )}
            </div>

            {open && (
              <div id={`${switchId}-hours`} className="mt-2 space-y-2 border-t pt-3 sm:ml-12">
                {day.intervals.map((interval, index) => (
                  <div key={index} className="flex items-center gap-1 sm:gap-2">
                    <Input
                      type="time"
                      step={900}
                      aria-label={`${label}: hora inicial del intervalo ${index + 1}`}
                      className={TIME_INPUT}
                      value={interval.start}
                      onChange={(e) => updateInterval(day, index, { start: e.target.value })}
                    />
                    <span className="text-muted-foreground">–</span>
                    <Input
                      type="time"
                      step={900}
                      aria-label={`${label}: hora final del intervalo ${index + 1}`}
                      className={TIME_INPUT}
                      value={interval.end}
                      onChange={(e) => updateInterval(day, index, { end: e.target.value })}
                    />
                    {day.intervals.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Quitar intervalo"
                        onClick={() =>
                          updateDay(day.dayOfWeek, { intervals: day.intervals.filter((_, i) => i !== index) })
                        }
                      >
                        <X />
                      </Button>
                    )}
                  </div>
                ))}
                <div className="flex flex-wrap items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-primary hover:text-primary"
                    onClick={() =>
                      updateDay(day.dayOfWeek, { intervals: [...day.intervals, suggestNextInterval(day.intervals)] })
                    }
                  >
                    <Plus /> Agregar intervalo
                  </Button>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button type="button" variant="ghost" size="sm" className="text-muted-foreground" onClick={() => copyToActiveDays(day)}>
                        <Copy /> Copiar a los demás días
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Copia este horario a todos los días activos</TooltipContent>
                  </Tooltip>
                </div>
                {error && <p className="text-xs font-medium text-destructive">{error}</p>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
