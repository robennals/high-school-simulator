/** Short constructors for effects, so scene files read like the rulebook. */
import type { Ability, Effect, Role } from './types';

/** Change the Bond between two roles (usually `you` and someone). */
export const bond = (a: Role, b: Role, d: number): Effect => ({ kind: 'bond', a, b, d });
/** Everyone here (except `except`) changes Bond with `b`. */
export const bondWatchers = (b: Role, d: number, except: Role[] = []): Effect => ({ kind: 'bondWatchers', b, d, except });
/** A status contest: the winner moves up a step and the loser down, for each other and everyone watching. */
export const win = (winner: Role, loser: Role): Effect => ({ kind: 'win', winner, loser });
export const respect = (from: Role | 'watchers', to: Role, d: number): Effect => ({ kind: 'respect', from, to, d });
export const energy = (d: number): Effect => ({ kind: 'energy', d });
export const grades = (d: number): Effect => ({ kind: 'grades', d });
export const story = (s: 'putdown' | 'leaveout' | 'turneddown' | 'lied', actor: Role, target: Role): Effect => ({ kind: 'story', story: s, actor, target });
export const favor = (debtor: Role): Effect => ({ kind: 'favor', debtor });
export const hangout = (w: Role): Effect => ({ kind: 'hangout', with: w });
/** You split off with these crowd-mates: a new crowd at a new table, which you lead. */
export const split = (...w: Role[]): Effect => ({ kind: 'split', with: w });
/** One of your abilities goes up by `d` (to at most 5). */
export const skillUp = (ability: Ability, d = 1): Effect => ({ kind: 'skill', ability, d });
/** You join an activity's team. */
export const join = (activity: string): Effect => ({ kind: 'join', activity });
