/**
 * Saving a Hallways game at the start of each day, in localStorage. The world is plain data, so it saves
 * as JSON; only the random numbers are kept as their position. Loading puts the game back at the start of
 * that day. A save from an older version (SAVE_VERSION) isn't loaded.
 */
import { Rng } from '../../../sim/rng';
import type { World } from '../world/types';

export const KEY = 'hallways:save';
export const SAVE_VERSION = 4;

interface Saved {
  version: number;
  label: string;
  world: Omit<World, 'rng'> & { rngPosition: number };
}

export function saveGame(w: World, label: string): void {
  const { rng, ...rest } = w;
  const saved: Saved = { version: SAVE_VERSION, label, world: { ...rest, rngPosition: rng.position } };
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // Saving is a convenience; a full or blocked storage shouldn't stop the game.
  }
}

export function loadGame(): { label: string; world: World } | null {
  const raw = localStorage.getItem(KEY);
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw) as Saved;
    if (saved.version !== SAVE_VERSION) return null;
    const { rngPosition, ...rest } = saved.world;
    return { label: saved.label, world: { ...rest, rng: Rng.at(rngPosition) } };
  } catch {
    return null;
  }
}

export function clearSave(): void {
  localStorage.removeItem(KEY);
}
