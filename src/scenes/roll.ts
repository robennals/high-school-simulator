/**
 * The roll: 2d6 plus modifiers. 10 or more is a hit, 7–9 a mixed result (it works, at a cost), 6 or less a
 * miss. Modifiers add up to at most ±3, so nothing is ever certain.
 */
import type { Rng } from '../sim/rng';
import type { Mod } from './types';

export const HIT = 10;
export const MIXED = 7;
export const MAX_MOD = 3;

export type Result = 'hit' | 'mixed' | 'miss';

export function total(mods: readonly Mod[]): number {
  const t = mods.reduce((s, m) => s + m.d, 0);
  return Math.max(-MAX_MOD, Math.min(MAX_MOD, t));
}

/** The chances of each result with this modifier, in 36ths. */
export function chances(mod: number): Record<Result, number> {
  const out = { hit: 0, mixed: 0, miss: 0 };
  for (let a = 1; a <= 6; a++)
    for (let b = 1; b <= 6; b++) {
      const r = a + b + mod;
      out[r >= HIT ? 'hit' : r >= MIXED ? 'mixed' : 'miss']++;
    }
  return out;
}

export interface Rolled {
  dice: [number, number];
  mod: number;
  result: Result;
}

export function roll(rng: Rng, mods: readonly Mod[]): Rolled {
  const dice: [number, number] = [1 + rng.int(6), 1 + rng.int(6)];
  const mod = total(mods);
  const r = dice[0] + dice[1] + mod;
  return { dice, mod, result: r >= HIT ? 'hit' : r >= MIXED ? 'mixed' : 'miss' };
}
