/**
 * Chemistry (docs/design/crowds.md): how well two people would get on, fixed and mutual, and hidden until
 * they've spent time together. It comes from what really predicts friendship — shared interests, agreeing
 * on things you care about — plus an unpredictable "click". It sets how fast two people get closer, and
 * whether they can become Friends at all. You find it out by spending time with someone: explore or exploit.
 */
import type { World } from '../cards/types';
import { Rng, clamp } from '../sim/rng';

export const CHEMISTRY = {
  min: -3,
  max: 3,
  /** Each shared interest adds this, up to `interestsMax`. */
  perInterest: 1,
  interestsMax: 2,
  /** Agreeing (or disagreeing) on this many more strong opinions than the other way: +1 (or −1). */
  opinionsFor: 2,
  /** The unpredictable part: a click from −`click` to +`click`. */
  click: 2,
  /** Becoming Friends needs at least this much chemistry (real moments don't happen below it). */
  friendsFrom: 0,
  /** Days together before you have a rough idea (±1), and before you know for sure. */
  hintAfter: 1,
  knownAfter: 3,
} as const;

const store = new WeakMap<World, Int8Array>();

/** The chemistry between every pair, worked out once per school (a*n+b, symmetric). */
export function chemistryTable(w: World): Int8Array {
  let t = store.get(w);
  if (t) return t;
  const n = w.n;
  t = new Int8Array(n * n);
  // Its own dice, seeded from this school's names, so adding chemistry doesn't change the rest of the
  // school's randomness (and different schools click differently).
  let seed = 7;
  for (const p of w.people) for (let i = 0; i < p.name.length; i++) seed = (Math.imul(seed, 31) + p.name.charCodeAt(i)) | 0;
  const rng = new Rng(seed >>> 0);
  for (let a = 0; a < n; a++)
    for (let b = a + 1; b < n; b++) {
      const pa = w.people[a];
      const pb = w.people[b];
      let shared = 0;
      for (const i of pa.interests.keys()) if (pb.interests.has(i)) shared++;
      let agree = 0;
      for (let k = 0; k < pa.opinions.length; k++) {
        const x = pa.opinions[k];
        const y = pb.opinions[k];
        if (Math.abs(x) >= 1 && Math.abs(y) >= 1) agree += Math.sign(x) === Math.sign(y) ? 1 : -1;
      }
      const opinions = agree >= CHEMISTRY.opinionsFor ? 1 : agree <= -CHEMISTRY.opinionsFor ? -1 : 0;
      const click = rng.int(2 * CHEMISTRY.click + 1) - CHEMISTRY.click;
      const v = clamp(Math.min(CHEMISTRY.interestsMax, shared * CHEMISTRY.perInterest) + opinions + click, CHEMISTRY.min, CHEMISTRY.max);
      t[a * n + b] = t[b * n + a] = v;
    }
  store.set(w, t);
  return t;
}

export function chemistry(w: World, a: number, b: number): number {
  return chemistryTable(w)[a * w.n + b];
}

/** What the player has found out about their chemistry with each person. */
export interface Discovery {
  /** Days spent in the same place. */
  days: Map<number, number>;
  /** The rough guess (chemistry ± 1) made after the first day, per person. */
  guess: Map<number, number>;
  /** The last day counted, per person (one day counts once). */
  lastDay: Map<number, number>;
}

export const newDiscovery = (): Discovery => ({ days: new Map(), guess: new Map(), lastDay: new Map() });

/**
 * Count a day spent with someone. Returns 'known' the day you find out for sure, otherwise null. The rough
 * guess is made once, on the first day, and can be off by one either way.
 */
export function spendDay(w: World, d: Discovery, you: number, id: number, rng: Rng): 'known' | null {
  if (d.lastDay.get(id) === w.day) return null;
  d.lastDay.set(id, w.day);
  const n = (d.days.get(id) ?? 0) + 1;
  d.days.set(id, n);
  if (n === CHEMISTRY.hintAfter) d.guess.set(id, clamp(chemistry(w, you, id) + rng.int(3) - 1, CHEMISTRY.min, CHEMISTRY.max));
  return n === CHEMISTRY.knownAfter ? 'known' : null;
}

/**
 * What you can see of your chemistry with someone: "?" if you haven't spent time with them, a guess with a
 * "?" after a day or two, the real thing after three. ✦✦✦ really click, ✦✦ click, ✦ some, · nothing much,
 * ⊘ don't click.
 */
export function chemistrySign(w: World, d: Discovery, you: number, id: number): string {
  const days = d.days.get(id) ?? 0;
  if (days < CHEMISTRY.hintAfter) return '?';
  const v = days >= CHEMISTRY.knownAfter ? chemistry(w, you, id) : d.guess.get(id)!;
  const sign = v >= 3 ? '✦✦✦' : v === 2 ? '✦✦' : v === 1 ? '✦' : v === 0 ? '·' : '⊘';
  return days >= CHEMISTRY.knownAfter ? sign : `${sign}?`;
}

/** What two people have in common, in words, for when you find out ("you both love anime"). */
export function inCommon(w: World, a: number, b: number): string | null {
  const shared = [...w.people[a].interests.keys()].filter((i) => w.people[b].interests.has(i));
  return shared.length ? shared.join(' and ') : null;
}
