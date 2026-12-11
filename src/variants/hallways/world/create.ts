/** Make a school: people with hidden traits, a few groups with ranks, and who likes whom to begin with. */
import { ABILITIES, HAIR_COLORS, HERITAGES, type Ability, type Look } from '../../../sim/content';
import { Rng, clamp } from '../../../sim/rng';
import { setLike } from './liking';
import { GROUP_KINDS, dress } from './looks';
import { rankFromScratch } from './rank';
import { DEFAULT_SETTINGS, PLAYER, TUNING, type Group, type Person, type Settings, type World } from './types';

export interface You {
  name: string;
  gender: 'boy' | 'girl';
  strength: Ability;
  look: Look;
}

export function createWorld(seed: number, you: You, overrides: Partial<Settings> = {}): World {
  const settings = { ...DEFAULT_SETTINGS, ...overrides };
  const rng = new Rng(seed);
  const n = settings.people + 1;
  const people: Person[] = [
    {
      id: PLAYER,
      name: you.name,
      gender: you.gender,
      skin: 0,
      hair: 0,
      look: you.look,
      prop: null,
      traits: { niceness: 1, strength: you.strength, common: 3, drive: 1 },
      meanness: 0,
      noticed: 0,
    },
  ];
  // Everyone has their own first name, the player's included, so a first name is enough to tell people apart.
  const used = new Set<string>([you.name.split(' ')[0]]);
  for (let id = 1; id < n; id++) people.push(makePerson(rng, id, used));

  const w: World = {
    rng,
    settings,
    n,
    people,
    L: new Array(n * n).fill(0),
    groups: makeGroups(rng, settings),
    day: 0,
    period: 0,
    energy: settings.energyPerDay,
    attacks: [],
    know: { seen: one(n), met: one(n), groups: {}, order: {}, heads: {}, showedOff: {}, traits: Array.from({ length: n }, () => []), ties: {} },
    changes: [],
    news: [],
    lessons: [],
    pendingLessons: [],
    asked: new Array(n).fill(0),
  };
  for (const p of people.slice(1)) dress(rng, p, w.groups.find((g) => g.members.includes(p.id)) ?? null);
  startingLikes(w);
  rankFromScratch(w);
  return w;
}

/** An array of n zeros with a 1 for the player, who always knows themself. */
function one(n: number): number[] {
  const a = new Array(n).fill(0);
  a[PLAYER] = 1;
  return a;
}

/** First names in the shared lists that could be a boy's or a girl's, left out so it's clear who's who. */
const EITHER_GENDER = new Set(['Riley', 'Jordan', 'Kai', 'Sam']);

/** The first names a boy or a girl can have. */
function firstNames(heritage: (typeof HERITAGES)[number], gender: 'boy' | 'girl'): string[] {
  return (gender === 'boy' ? heritage.boys : heritage.girls).filter((n) => !EITHER_GENDER.has(n));
}

/** A name for the player to start with, or spin for another: first and last name from the same heritage. */
export function suggestName(gender: 'boy' | 'girl', pick: <T>(items: readonly T[]) => T): string {
  const heritage = pick(HERITAGES);
  return `${pick(firstNames(heritage, gender))} ${pick(heritage.last)}`;
}

/** A new person, with a first name nobody in `usedFirstNames` has (which it then adds to). */
function makePerson(rng: Rng, id: number, usedFirstNames: Set<string>): Person {
  const gender = rng.chance(0.5) ? 'boy' : 'girl';
  let heritage = HERITAGES[0];
  let first = '';
  do {
    heritage = rng.pick(HERITAGES);
    first = rng.pick(firstNames(heritage, gender));
  } while (usedFirstNames.has(first));
  usedFirstNames.add(first);
  const name = `${first} ${rng.pick(heritage.last)}`;
  return {
    id,
    name,
    gender,
    skin: rng.pick(heritage.skin),
    hair: rng.int(HAIR_COLORS),
    look: 'plain',
    prop: null,
    traits: {
      niceness: Math.round(clamp(rng.normal(0.3, 1), -2, 2)),
      strength: rng.pick(ABILITIES),
      common: rng.int(4),
      drive: rng.weighted([0.35, 0.4, 0.25]),
    },
    meanness: 0,
    noticed: 0,
  };
}

/**
 * Groups of 5–8 to start (so there's room to grow to 10), from a shuffled school, leaving a few people in
 * no group; then some members also join a second group.
 */
function makeGroups(rng: Rng, s: Settings): Group[] {
  const ids = rng.shuffle(Array.from({ length: s.people }, (_, i) => i + 1));
  const perGroup = Math.max(5, Math.min(8, Math.floor((s.people * 0.85) / s.groups)));
  const groups: Group[] = [];
  let at = 0;
  for (let g = 0; g < s.groups; g++) {
    const size = clamp(perGroup + rng.int(3) - 1, 5, 8);
    const kind = GROUP_KINDS[g % GROUP_KINDS.length];
    groups.push({ id: g, name: kind.name, color: g, ability: kind.ability, look: kind.look, members: ids.slice(at, at + size), alive: true, since: 0 });
    at += size;
  }
  for (const g of groups) {
    for (const m of [...g.members]) {
      if (!rng.chance(0.15)) continue;
      const other = rng.pick(groups);
      if (other !== g && other.members.length < 10 && !other.members.includes(m)) other.members.push(m);
    }
  }
  return groups;
}

/**
 * Who likes whom at the start: some noise, more for groupmates and people good at the same thing, and
 * each group has a few members everyone in it likes more (who end up near the top).
 */
function startingLikes(w: World): void {
  const { rng, n, people } = w;
  for (let a = 1; a < n; a++) {
    for (let b = 1; b < n; b++) {
      if (a === b) continue;
      let v = rng.normal(0, 12);
      if (people[a].traits.strength === people[b].traits.strength) v += 8;
      if (people[a].look === people[b].look) v += TUNING.sameLookStart;
      setLike(w, a, b, v);
    }
    setLike(w, a, PLAYER, rng.normal(0, 4) + (people[a].look === people[PLAYER].look ? TUNING.sameLookStart : 0));
  }
  for (const g of w.groups) {
    const appeal = new Map(g.members.map((m) => [m, rng.normal(0, 12) + 4 * people[m].traits.drive]));
    for (const a of g.members) for (const b of g.members) if (a !== b) setLike(w, a, b, w.L[a * n + b] + 25 + appeal.get(b)!);
  }
}
