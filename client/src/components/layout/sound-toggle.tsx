import { Volume2, VolumeX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSound } from '@/hooks/use-sound';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export function SoundToggle() {
  const { enabled, volume, toggle, setVolume, play } = useSound();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-9 rounded-full"
          aria-label={enabled ? 'Mute sounds' : 'Enable sounds'}
          title={enabled ? 'Sound on' : 'Sound off'}
        >
          {enabled ? <Volume2 className="size-[17px]" /> : <VolumeX className="size-[17px]" />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="flex items-center justify-between">
          <span>Interface sounds</span>
          <button
            type="button"
            onClick={() => { toggle(); if (!enabled) play('click'); }}
            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${enabled ? 'bg-primary' : 'bg-muted-foreground/30'}`}
            aria-label={enabled ? 'Turn sounds off' : 'Turn sounds on'}
            role="switch"
            aria-checked={enabled}
          >
            <span className={`inline-block size-3.5 transform rounded-full bg-white shadow transition-transform ${enabled ? 'translate-x-4' : 'translate-x-1'}`} />
          </button>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <div className="px-2 py-2">
          <div className="mb-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
            <span>Volume</span>
            <span className="num">{Math.round(volume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(volume * 100)}
            onChange={(e) => setVolume(Number(e.target.value) / 100)}
            className="h-2 w-full cursor-pointer appearance-none rounded-full bg-muted accent-[var(--color-primary)]"
            aria-label="Sound volume"
          />
          <p className="mt-2 text-[10.5px] text-muted-foreground/80">Short, subtle UI feedback. Saved on this device.</p>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
