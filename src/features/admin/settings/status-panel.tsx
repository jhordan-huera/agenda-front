import type { ReactNode } from "react";
import { Link } from "react-router";
import { useAdminStats, useBillingAccounts, usePlatformSettings, useWhatsAppTeamStatus } from "@/hooks/queries/use-admin";
import { DEFAULT_TIMEZONE } from "@/lib/constants/app";
import { getZonedNow } from "@/lib/time";
import { cn } from "@/lib/utils";
import { FigureChip } from "../figure-card";
import { Panel } from "../overview/panel";
import { platformStatus, type Section, type StatusItem } from "./platform-status";

const TILE = "flex min-w-0 flex-col gap-1 rounded-lg px-3.5 py-3 text-left ring-1 ring-foreground/10";

function Tile({ item, onSection, children }: { item: StatusItem; onSection: (section: Section) => void; children: ReactNode }) {
  const className = cn(TILE, !item.ready && "bg-amber-50 ring-amber-400/70 dark:bg-amber-500/10 dark:ring-amber-500/50");
  const active = "cursor-pointer outline-none hover:ring-foreground/30 focus-visible:ring-3 focus-visible:ring-ring/50";
  if (item.to) {
    return (
      <Link to={item.to} className={cn(className, active)}>
        {children}
      </Link>
    );
  }
  if (!item.section) return <div className={className}>{children}</div>;
  return (
    <button type="button" onClick={() => onSection(item.section!)} className={cn(className, active)}>
      {children}
    </button>
  );
}

/** «Estado de la plataforma» (spec 081): cada pieza con su estado; al tocarla, a donde se arregla. */
export function StatusPanel({ onSection }: { onSection: (section: Section) => void }) {
  const settings = usePlatformSettings();
  const accounts = useBillingAccounts();
  const chip = useWhatsAppTeamStatus();
  const stats = useAdminStats();
  const items = platformStatus({ settings: settings.data, accounts: accounts.data?.bankAccounts.length, chip: chip.data, health: stats.data?.health, today: getZonedNow(DEFAULT_TIMEZONE).date });
  const ready = items.filter((item) => item.ready).length;
  if (items.length === 0) return null;
  return (
    <Panel id="estado" title="Estado de la plataforma" aside={<FigureChip tone={ready === items.length ? "good" : "warning"}>{ready === items.length ? "todo listo" : `${ready} de ${items.length} listo`}</FigureChip>}>
      <ul className="mt-4 grid grid-cols-1 gap-2.5 @[22rem]:grid-cols-2 @[36rem]:grid-cols-3">
        {items.map((item) => (
          <li key={item.key} className="grid">
            <Tile item={item} onSection={onSection}>
              <span className="text-xs text-muted-foreground">{item.label}</span>
              <span className="flex items-center gap-2 font-bold">
                <span aria-hidden className={cn("size-2 shrink-0 rounded-full", item.ready ? "bg-emerald-600 dark:bg-emerald-400" : "bg-amber-500")} />
                {item.text}
              </span>
            </Tile>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
