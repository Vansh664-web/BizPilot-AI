import { useSyncExternalStore, useCallback } from 'react';
import { SoundManager, type SoundName } from '@/lib/sound-manager';

function subscribe(cb: () => void) {
  return SoundManager.subscribe(cb);
}

function getSnapshot() {
  return JSON.stringify(SoundManager.getPrefs());
}

function getServerSnapshot() {
  return JSON.stringify({ enabled: false, volume: 0.3 });
}

export function useSound() {
  const raw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const prefs = JSON.parse(raw) as { enabled: boolean; volume: number };

  const play = useCallback((name: SoundName) => SoundManager.play(name), []);
  const toggle = useCallback(() => SoundManager.toggle(), []);
  const setEnabled = useCallback((v: boolean) => SoundManager.setEnabled(v), []);
  const setVolume = useCallback((v: number) => SoundManager.setVolume(v), []);

  return { ...prefs, play, toggle, setEnabled, setVolume };
}
