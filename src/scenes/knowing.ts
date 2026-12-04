/**
 * Getting to know people (docs/design/knowing.md): everything personal about someone is hidden until you've
 * spent time with them — how well you'd get on (chemistry), what they're good at, and whether you can
 * trust them. Each comes into focus at its own pace, from "?" to a guess to for sure, and trust can also
 * be learned the hard way.
 */
import { LEVEL } from '../cards/rules';
import type { World } from '../cards/types';
import { applyEffects, bond, noEffects } from '../cards/world';
import type { Ability } from '../sim/content';
import { Rng, clamp } from '../sim/rng';
import { CHEMISTRY, chemistry, honesty, inCommon, type Honesty } from './chemistry';
import { crowdsOf, crowds, everyoneIn } from './crowds';
import { shortName } from './names';

export const KNOWING = {
  /** Days together before a guess at what they're good at, and before you know for sure. */
  skillGuessAfter: 2,
  skillKnownAfter: 4,
  /** A guess at what they're good at is right this often. */
  skillGuessRight: 0.7,
  /** Days together before you get a sense of whether to trust them; it's right this often. */
  trustSenseAfter: 6,
  trustSenseRight: 2 / 3,
  /** Days together before a loyal friend has shown it for sure. */
  loyalKnownAfter: 10,
  /** Open up to someone two-faced, and they spread it this often... */
  spillChance: 1 / 3,
  /** ...this many days later. */
  spillAfterDays: 2,
  /** Being spread about: people in their crowds respect you this much less, and your Bond with them changes this much. */
  spillRespect: -1,
  spillBond: -3,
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
  /** A sense of whether to trust them, after six days (can be wrong). */
  trustGuess: Map<number, Honesty>;
  /** What you know for sure about trust, from what happened. */
  trustKnown: Map<number, Honesty>;
}

export const newDiscovery = (): Discovery => ({ days: new Map(), lastDay: new Map(), chemGuess: new Map(), skillGuess: new Map(), trustGuess: new Map(), trustKnown: new Map() });

/** People you already know well when the year starts (old friends from middle school): you know them for sure. */
export function knowOldFriends(w: World, d: Discovery, you: number) {
  for (let id = 0; id < w.n; id++) {
    if (id === you || bond(w, you, id) < LEVEL.friendly) continue;
    d.days.set(id, KNOWING.loyalKnownAfter);
    if (honesty(w, id) !== 'two-faced') d.trustKnown.set(id, honesty(w, id));
  }
}

/** The days you've spent with someone. */
export const daysWith = (d: Discovery, id: number) => d.days.get(id) ?? 0;

/**
 * Count a day spent with someone, and say what you found out today, if anything worth a line: chemistry for
 * sure (when it's notable), what they're good at for sure, a sense of whether to trust them, or that a
 * loyal friend has shown it.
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
  if (n === KNOWING.trustSenseAfter && !d.trustKnown.has(id)) {
    const real = honesty(w, id);
    const all: Honesty[] = ['loyal', 'ordinary', 'two-faced'];
    d.trustGuess.set(id, rng.chance(KNOWING.trustSenseRight) ? real : rng.pick(all.filter((h) => h !== real)));
  }
  if (n === KNOWING.loyalKnownAfter && honesty(w, id) === 'loyal' && !d.trustKnown.has(id)) {
    d.trustKnown.set(id, 'loyal');
    out.push(`${name} has had your back every time. You can trust ${name}.`);
  }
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

/** Whether you can trust them, as far as you know: "", "seems loyal?", "loyal", "two-faced" … */
export function trustNote(d: Discovery, id: number): string {
  const known = d.trustKnown.get(id);
  if (known) return known === 'ordinary' ? '' : known;
  const guess = d.trustGuess.get(id);
  return guess && guess !== 'ordinary' ? `seems ${guess}?` : '';
}

/** Everything you know about someone, in one short line, or "?" if you've never spent time with them. */
export function profile(w: World, d: Discovery, you: number, id: number): string {
  if (!daysWith(d, id)) return '?';
  return [chemistrySign(w, d, you, id), skillNote(w, d, id), trustNote(d, id)].filter(Boolean).join(', ');
}

// ---------------------------------------------------------------- being spread about

/** Things you opened up about that someone two-faced will spread: who, and the day it comes out. */
const pending = new WeakMap<World, { by: number; day: number }[]>();

/** You opened up to these people: any two-faced one may spread it in a couple of days. */
export function openedUpTo(w: World, ids: number[], rng: Rng) {
  const list = pending.get(w) ?? [];
  for (const id of ids) if (honesty(w, id) === 'two-faced' && rng.chance(KNOWING.spillChance)) list.push({ by: id, day: w.day + KNOWING.spillAfterDays });
  pending.set(w, list);
}

/**
 * Anything due comes out today: the people in the spreader's crowds respect you a little less, you like
 * the spreader a lot less, and you know for sure they're two-faced. Returns a line for each.
 */
export function spills(w: World, d: Discovery, you: number): string[] {
  const list = pending.get(w) ?? [];
  const due = list.filter((s) => s.day <= w.day);
  pending.set(w, list.filter((s) => s.day > w.day));
  const out: string[] = [];
  const c = crowds(w);
  for (const s of due) {
    const fx = noEffects();
    const heard = new Set(crowdsOf(c, s.by).flatMap((t) => everyoneIn(c, t)));
    for (const h of heard) if (h !== you && h !== s.by) fx.respect.push({ from: h, to: you, d: KNOWING.spillRespect });
    fx.bond.push({ a: you, b: s.by, d: KNOWING.spillBond });
    applyEffects(w, fx, s.by, []);
    d.trustKnown.set(s.by, 'two-faced');
    const who = shortName(w, s.by);
    out.push(`✗ What you told ${who} is all over ${who}’s crowd. ${who} is two-faced.`);
  }
  return out;
}
