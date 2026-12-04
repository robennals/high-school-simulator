/**
 * Getting to know people (docs/design/knowing.md): everything personal about someone is hidden until you've
 * spent time with them — how well you'd get on (chemistry) and what they're good at. Each comes into focus
 * at its own pace, from "?" to a guess to for sure.
 */
import { LEVEL } from '../cards/rules';
import type { World } from '../cards/types';
import { bond } from '../cards/world';
import type { Ability } from '../sim/content';
import { Rng, clamp } from '../sim/rng';
import { CHEMISTRY, chemistry, inCommon } from './chemistry';
import { shortName } from './names';

export const KNOWING = {
  /** Days together before a guess at what they're good at, and before you know for sure. */
  skillGuessAfter: 2,
  skillKnownAfter: 4,
  /** A guess at what they're good at is right this often. */
  skillGuessRight: 0.7,
  /** Old friends from middle school count as this many days together. */
  oldFriendDays: 10,
} as const;

// ---------------------------------------------------------------- what they're good at

const SKILL_WORDS: Record<Ability, string> = { humor: 'being funny', athletics: 'sports', academics: 'schoolwork', arts: 'art and music', style: 'style', tech: 'tech' };

/** Someone's best ability (ties: the first). */
export function goodAt(w: World, id: number): Ability {
  const ab = w.people[id].abilities;
  return (Object.keys(ab) as Ability[]).reduce((x, y) => (ab[y] > ab[x] ? y : x));
}

// ---------------------------------------------------------------- what you know

/** What the player has found out about people, by spending time with them and by what happens. */
export interface Discovery {
  /** Days spent in the same place, per person (one day counts once). */
  days: Map<number, number>;
  lastDay: Map<number, number>;
  /** The guess at chemistry (± 1) made after the first day. */
  chemGuess: Map<number, number>;
  /** The guess at what they're good at, made after two days. */
  skillGuess: Map<number, Ability>;
}

export const newDiscovery = (): Discovery => ({ days: new Map(), lastDay: new Map(), chemGuess: new Map(), skillGuess: new Map() });

/** People you already know well when the year starts (old friends from middle school): you know them for sure. */
export function knowOldFriends(w: World, d: Discovery, you: number) {
  for (let id = 0; id < w.n; id++) {
    if (id === you || bond(w, you, id) < LEVEL.friendly) continue;
    d.days.set(id, KNOWING.oldFriendDays);
  }
}

/** The days you've spent with someone. */
export const daysWith = (d: Discovery, id: number) => d.days.get(id) ?? 0;

/**
 * Count a day spent with someone, and say what you found out today, if anything worth a line: chemistry for
 * sure (when it's notable), or what they're good at for sure.
 */
export function spendDay(w: World, d: Discovery, you: number, id: number, rng: Rng): string[] {
  if (d.lastDay.get(id) === w.day) return [];
  d.lastDay.set(id, w.day);
  const n = daysWith(d, id) + 1;
  d.days.set(id, n);
  const name = shortName(w, id);
  const out: string[] = [];
  if (n === CHEMISTRY.hintAfter) d.chemGuess.set(id, clamp(chemistry(w, you, id) + rng.int(3) - 1, CHEMISTRY.min, CHEMISTRY.max));
  if (n === CHEMISTRY.knownAfter) {
    const chem = chemistry(w, you, id);
    const shared = inCommon(w, you, id);
    if (chem >= 2) out.push(`✦ You and ${name} really get on${shared ? `: you’re both into ${shared}` : ''}.`);
    else if (chem <= -1) out.push(`⊘ You and ${name} just don’t click.`);
  }
  if (n === KNOWING.skillGuessAfter) {
    const right = goodAt(w, id);
    const others = (Object.keys(SKILL_WORDS) as Ability[]).filter((a) => a !== right);
    d.skillGuess.set(id, rng.chance(KNOWING.skillGuessRight) ? right : rng.pick(others));
  }
  if (n === KNOWING.skillKnownAfter) out.push(`${name} turns out to be really into ${SKILL_WORDS[goodAt(w, id)]}.`);
  return out;
}

/**
 * Your chemistry with someone, as far as you know: "?" before a day together, a guess with "?" after, the
 * real thing after three days. ✦✦✦ really click, ✦✦ click, ✦ some, · nothing much, ⊘ don't click.
 */
export function chemistrySign(w: World, d: Discovery, you: number, id: number): string {
  const days = daysWith(d, id);
  if (days < CHEMISTRY.hintAfter) return '?';
  const v = days >= CHEMISTRY.knownAfter ? chemistry(w, you, id) : d.chemGuess.get(id) ?? chemistry(w, you, id);
  const sign = v >= 3 ? '✦✦✦' : v === 2 ? '✦✦' : v === 1 ? '✦' : v === 0 ? '·' : '⊘';
  return days >= CHEMISTRY.knownAfter ? sign : `${sign}?`;
}

/** What they're good at, as far as you know: "", "sports?" or "sports". */
export function skillNote(w: World, d: Discovery, id: number): string {
  const days = daysWith(d, id);
  if (days >= KNOWING.skillKnownAfter) return SKILL_WORDS[goodAt(w, id)];
  const guess = d.skillGuess.get(id);
  return guess ? `${SKILL_WORDS[guess]}?` : '';
}

/** Everything you know about someone, in one short line, or "?" if you've never spent time with them. */
export function profile(w: World, d: Discovery, you: number, id: number): string {
  if (!daysWith(d, id)) return '?';
  return [chemistrySign(w, d, you, id), skillNote(w, d, id)].filter(Boolean).join(', ');
}
