import { ChevronsUpDown, ExternalLink, LogOut, Settings } from "@/components/icons";
import { Link } from "react-router";
import { UserAvatar } from "@/components/shared/user-avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useThemeMode } from "@/features/theme/use-theme-mode";
import { THEME_MODE_LABELS } from "@/lib/constants/app";
import { useCurrentUser } from "@/hooks/queries/use-account";
import { getFullName } from "@/lib/format";
import { useSignOut } from "./use-sign-out";

/** `compact`: sólo el avatar, con el nombre al pasar el ratón (el menú encogido, spec 036). */
export function UserMenu({ onNavigate, compact = false, platform = false, business }: {
  onNavigate?: () => void;
  compact?: boolean;
  platform?: boolean;
  business?: { slug: string; name: string } | null;
}) {
  const { data: user } = useCurrentUser();
  const { mode, setMode } = useThemeMode();
  const signOut = useSignOut();

  if (!user) return <Skeleton className={compact ? "mx-auto size-10 rounded-full" : "h-12 w-full"} />;
  const name = getFullName(user);

  return (
    <DropdownMenu>
      {compact ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger
              aria-label={`${name}: cuenta`}
              className="mx-auto flex size-10 items-center justify-center rounded-xl outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:bg-muted"
            >
              <UserAvatar className="pointer-events-none" name={name} src={user.avatarUrl} />
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={8}>
            {name}
          </TooltipContent>
        </Tooltip>
      ) : (
        <DropdownMenuTrigger className="flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:bg-muted">
          <UserAvatar className="pointer-events-none" name={name} src={user.avatarUrl} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{name}</span>
            <span className="block text-xs text-muted-foreground">Ver cuenta</span>
          </span>
          <ChevronsUpDown className="size-4 text-muted-foreground" aria-hidden />
        </DropdownMenuTrigger>
      )}
      <DropdownMenuContent
        side={compact ? "right" : "top"}
        align={compact ? "end" : "start"}
        className={compact ? "min-w-56" : "w-(--radix-dropdown-menu-trigger-width) min-w-56"}
      >
        <DropdownMenuLabel className="max-w-64 break-words">
          {name}
          <span className="block text-xs font-normal text-muted-foreground [overflow-wrap:anywhere]">{user.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to={platform ? "/admin/settings" : "/dashboard/settings"} onClick={onNavigate}>
            <Settings /> Configuración
          </Link>
        </DropdownMenuItem>
        {business && (
          <DropdownMenuItem asChild>
            <a href={`/book/${business.slug}`} target="_blank" rel="noreferrer">
              <ExternalLink /> Ver mi página de reservas
            </a>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs text-muted-foreground">Modo de pantalla</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={mode} onValueChange={(value) => {
          if (value === "auto" || value === "light" || value === "dark") setMode(value);
        }}>
          {(["light", "dark", "auto"] as const).map((value) => (
            <DropdownMenuRadioItem key={value} value={value}>{THEME_MODE_LABELS[value]}</DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={signOut}>
          <LogOut /> Cerrar sesión
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
