import { CircleHelp, LogOut, User } from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useAuth } from '@/hooks/use-auth';

function initials(email: string | null): string {
  if (!email) return 'G';
  const name = email.split('@')[0].replace(/[^a-zA-Z0-9]/g, '');
  return name.slice(0, 2).toUpperCase() || 'G';
}

export function UserMenu() {
  const { session, signOut } = useAuth();
  const email = session?.user.email ?? null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-primary to-chart-2 text-[11px] font-bold text-primary-foreground outline-none ring-offset-2 ring-offset-background transition-shadow hover:shadow-md focus-visible:ring-[3px] focus-visible:ring-ring/30"
          aria-label="Open account menu"
        >
          {email ? initials(email) : 'G'}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="font-normal">
          <span className="block text-[13px] font-semibold text-foreground">
            {email?.split('@')[0] ?? 'Guest'}
          </span>
          <span className="mt-0.5 block text-[11px] text-muted-foreground">{email ?? 'Not signed in'}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => toast.info('Signed-in account', { description: email ?? 'No email on this session.' })}
        >
          <User />
          Your profile
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => toast.info('Setup guide', { description: 'See README.md for database, keys and deployment steps.' })}
        >
          <CircleHelp />
          Help & support
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void signOut()}>
          <LogOut />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
