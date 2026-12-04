/**
 * Hidden traits (docs/design/knowing.md): chemistry between every pair, and each student's honesty.
 *
 * Chemistry: how well two people would get on, fixed and mutual, and hidden until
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
  // Its own dice, so adding chemistry doesn't change the rest of the school's randomness.
  const rng = new Rng(schoolSeed(w));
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

/** What two people have in common, in words, for when you find out ("you both love anime"). */
export function inCommon(w: World, a: number, b: number): string | null {
  const shared = [...w.people[a].interests.keys()].filter((i) => w.people[b].interests.has(i));
  return shared.length ? shared.join(' and ') : null;
}

// ---------------------------------------------------------------- trust

/** Whether someone can be trusted: loyal, ordinary, or two-faced. */
export type Honesty = 'loyal' | 'ordinary' | 'two-faced';

const honestyStore = new WeakMap<World, Honesty[]>();

/**
 * Each student's honesty, fixed for the year. Partly personality — the edgy and status-hungry are likelier to
 * be two-faced, the warm and traditional likelier to be loyal — and partly chance, so you can't read it off.
 */
export function honesty(w: World, id: number): Honesty {
  let all = honestyStore.get(w);
  if (!all) {
    const rng = new Rng(schoolSeed(w) ^ 0x5eed);
    all = w.people.map((p) => {
      const T = p.personality;
      const twoFaced = 0.06 + (T.statusDrive === 2 ? 0.12 : 0) + (T.A === -1 ? 0.1 : 0) - (T.A === 1 ? 0.04 : 0);
      const loyal = 0.2 + (T.A === 1 ? 0.15 : 0) + (T.O === -1 ? 0.1 : 0);
      const r = rng.next();
      return r < twoFaced ? 'two-faced' : r < twoFaced + loyal ? 'loyal' : 'ordinary';
    });
    honestyStore.set(w, all);
  }
  return all[id];
}

/** A seed from this school's names, so hidden traits have their own dice and differ between schools. */
export function schoolSeed(w: World): number {
  let seed = 7;
  for (const p of w.people) for (let i = 0; i < p.name.length; i++) seed = (Math.imul(seed, 31) + p.name.charCodeAt(i)) | 0;
  return seed >>> 0;
}
