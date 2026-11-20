import { CircleHelp, LogOut, Settings, UserRound } from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { ACTIVE_USER } from '@/lib/app-config';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export function UserMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-primary to-chart-2 text-[11px] font-bold text-primary-foreground outline-none ring-offset-2 ring-offset-background transition-shadow hover:shadow-md focus-visible:ring-[3px] focus-visible:ring-ring/30"
          aria-label="Open account menu"
        >
          {ACTIVE_USER.initials}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="font-normal">
          <span className="block text-[13px] font-semibold text-foreground">{ACTIVE_USER.name}</span>
          <span className="mt-0.5 block text-[11px] text-muted-foreground">{ACTIVE_USER.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() =>
            toast.info('Profile', { description: 'Sign-in and profile editing arrive in Phase 2.' })
          }
        >
          <UserRound />
          Your profile
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() =>
            toast.info('Workspace settings', { description: 'Team roles and preferences arrive in Phase 2.' })
          }
        >
          <Settings />
          Workspace settings
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => toast.info('Help & support', { description: 'Docs and support are coming.' })}
        >
          <CircleHelp />
          Help & support
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() =>
            toast.info('Authentication', { description: 'Supabase Auth is wired in Phase 2.' })
          }
        >
          <LogOut />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
