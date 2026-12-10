import { Palette } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ACCENTS, type Accent, useTheme } from '@/hooks/use-theme';

/** Accent theme picker. Swaps the brand/action colours only. */
export function AccentSwitcher() {
  const { accent, setAccent } = useTheme();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-9 rounded-full"
          aria-label="Change accent theme"
          title="Accent theme"
        >
          <Palette className="size-[17px]" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>Accent theme</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup value={accent} onValueChange={(value) => setAccent(value as Accent)}>
          {ACCENTS.map((item) => (
            <DropdownMenuRadioItem key={item.id} value={item.id} className="gap-2.5">
              <span
                className="size-3.5 shrink-0 rounded-full ring-1 ring-white/25"
                style={{ background: item.swatch }}
                aria-hidden="true"
              />
              <span className="flex-1">{item.label}</span>
              <span className="text-[10px] text-muted-foreground">{item.hint}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <p className="px-2 py-1.5 text-[10.5px] leading-relaxed text-muted-foreground">
          Saved on this device. Status colours stay the same in every theme.
        </p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
