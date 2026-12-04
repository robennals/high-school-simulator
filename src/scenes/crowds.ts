/**
 * Crowds (docs/design/crowds.md): the groups that sit together at lunch, as real units with a leader, a
 * pecking order inside, gatekeeping, loyalty, a reputation that rubs off, and the ways leaders get
 * replaced. Every rule here is one sentence in the rulebook.
 */
import { LEVEL } from '../cards/rules';
import type { World } from '../cards/types';
import { applyEffects, bond, deference, isFriend, noEffects } from '../cards/world';

export const CROWD = {
  /** Rule 1: your crowd is the table you sat at most over this many school days... */
  days: 5,
  /** ...if at least this many people usually sit there. */
  minSize: 3,
  /** Rule 3: a leader this Cool to you (Bond this or lower) keeps you out. */
  keepsOutAt: LEVEL.cool,
  /** Rule 6: you can split off with at least this many crowd-mates who are your Friends and not even Friendly with the leader... */
  splitBackers: 2,
  /** ...and the leader's Bond with each of you drops by this much. */
  splitBond: -2,
  /** Off-screen: an eligible status-hungry student splits off on a Sunday with this chance per point of drive. */
  splitChancePerDrive: 0.05,
} as const;

// ---------------------------------------------------------------- where people sit

/** Where each person sat at lunch today (−1 if alone or nowhere), per world. */
const lunchToday = new WeakMap<World, Int16Array>();
/** The last few days of lunch tables, most recent last. */
const lunchHistory = new WeakMap<World, Int16Array[]>();

export function usualTables(w: World): Int16Array {
  let h = lunchToday.get(w);
  if (!h) lunchToday.set(w, (h = new Int16Array(w.n).fill(-1)));
  return h;
}

/** Remember today's lunch tables (call once a school day, after everyone has sat down). */
export function recordLunch(w: World) {
  const hist = lunchHistory.get(w) ?? [];
  hist.push(usualTables(w).slice());
  while (hist.length > CROWD.days) hist.shift();
  lunchHistory.set(w, hist);
  cache.delete(w);
}

// ---------------------------------------------------------------- the crowds

export interface Crowds {
  /** Each person's crowd (a table number), or −1. */
  of: Int16Array;
  members: Map<number, number[]>;
  leader: Map<number, number>;
}

const cache = new WeakMap<World, Crowds>();
/** Each crowd's leader (rule 2): they stay leader until they're beaten in front of the crowd, or leave. */
const leaders = new WeakMap<World, Map<number, number>>();

/** Rule 1 and 2: who's in which crowd, and who leads each. */
export function crowds(w: World): Crowds {
  const hit = cache.get(w);
  if (hit) return hit;
  const hist = lunchHistory.get(w) ?? [];
  const of = new Int16Array(w.n).fill(-1);
  for (let id = 0; id < w.n; id++) {
    const counts = new Map<number, number>();
    for (const day of hist) if (day[id] >= 0) counts.set(day[id], (counts.get(day[id]) ?? 0) + 1);
    let best = -1;
    let most = 0;
    // The most days; on a tie, the most recent.
    for (let d = hist.length - 1; d >= 0; d--) {
      const t = hist[d][id];
      if (t >= 0 && (counts.get(t) ?? 0) > most) [best, most] = [t, counts.get(t)!];
    }
    of[id] = best;
  }
  const members = new Map<number, number[]>();
  for (let id = 0; id < w.n; id++) if (of[id] >= 0) members.set(of[id], [...(members.get(of[id]) ?? []), id]);
  for (const [t, ids] of members)
    if (ids.length < CROWD.minSize) {
      members.delete(t);
      for (const id of ids) of[id] = -1;
    }
  const leader = new Map<number, number>();
  const before = leaders.get(w) ?? new Map<number, number>();
  for (const [t, ids] of members) {
    const was = before.get(t);
    // A new crowd, or the leader left: whoever the crowd gives way to most.
    leader.set(t, was !== undefined && ids.includes(was) ? was : leaderOf(w, ids));
  }
  leaders.set(w, leader);
  const c = { of, members, leader };
  cache.set(w, c);
  return c;
}

/** How much the rest of a crowd gives way to `id`, in total. */
function given(w: World, ids: number[], id: number): number {
  return ids.reduce((s, o) => (o === id ? s : s + deference(w, o, id)), 0);
}

/** Rule 2: the member the others give way to most (ties: higher on the ladder). */
export function leaderOf(w: World, ids: number[]): number {
  return ids.reduce((a, b) => (given(w, ids, b) > given(w, ids, a) || (given(w, ids, b) === given(w, ids, a) && w.rank[b] > w.rank[a]) ? b : a));
}

/**
 * Rule 2: beat your crowd's leader in a contest in front of the crowd, when the crowd already gives way to
 * you at least as much as to them, and you lead it now. Call after the contest, with everyone who saw it.
 */
export function contestWon(w: World, winner: number, loser: number, watchers: number[]) {
  const c = crowds(w);
  const t = c.of[winner];
  if (t < 0 || c.of[loser] !== t || c.leader.get(t) !== loser) return;
  const crowd = c.members.get(t)!;
  // In front of the crowd: most of the rest of it saw.
  const saw = crowd.filter((m) => m !== winner && m !== loser && watchers.includes(m)).length;
  if (saw * 2 < crowd.length - 2 || given(w, crowd, winner) < given(w, crowd, loser)) return;
  c.leader.set(t, winner);
  w.tally.set('takeovers', (w.tally.get('takeovers') ?? 0) + 1);
}

/** Your place in your crowd: how many crowd-mates you outrank, out of how many. */
export function placeInCrowd(w: World, c: Crowds, id: number): { outrank: number; of: number } | null {
  const ids = c.members.get(c.of[id]);
  if (!ids) return null;
  const others = ids.filter((o) => o !== id);
  return { outrank: others.filter((o) => deference(w, o, id) > deference(w, id, o)).length, of: others.length };
}

/** Rule 3: whether a crowd's table has room for `joiner` (its leader isn't Cool to them). */
export function letsIn(w: World, c: Crowds, table: number, joiner: number): boolean {
  const lead = c.leader.get(table);
  return lead === undefined || c.of[joiner] === table || bond(w, lead, joiner) > CROWD.keepsOutAt;
}

/**
 * Who a watcher sides with in a contest between `a` and `b`: +1 for a, −1 for b, 0 for neither.
 * Friends back friends; then a crowd backs its own against outsiders (rule 4); otherwise it's who they like
 * and give way to more.
 */
export function side(w: World, c: Crowds, watcher: number, a: number, b: number): number {
  const fa = isFriend(w, watcher, a);
  const fb = isFriend(w, watcher, b);
  if (fa !== fb) return fa ? 1 : -1;
  const mine = c.of[watcher];
  if (mine >= 0) {
    const ca = c.of[a] === mine;
    const cb = c.of[b] === mine;
    if (ca !== cb) return ca ? 1 : -1;
  }
  return Math.sign(bond(w, watcher, a) - bond(w, watcher, b) + deference(w, watcher, a) - deference(w, watcher, b));
}

/**
 * Rule 5, each Sunday: your crowd's reputation rubs off on you. An outsider's Deference to each crowd member
 * moves 1 toward their Deference to that crowd's leader.
 */
export function crowdPull(w: World, c: Crowds) {
  const fx = noEffects();
  for (const [t, ids] of c.members) {
    const lead = c.leader.get(t)!;
    for (let o = 0; o < w.n; o++) {
      if (c.of[o] === t) continue;
      const toLead = deference(w, o, lead);
      for (const m of ids) if (m !== lead) fx.deference.push({ from: o, to: m, d: Math.sign(toLead - deference(w, o, m)) });
    }
  }
  applyEffects(w, fx, -1, []);
}

/** Rule 6: the crowd-mates who'd follow `id` if they split off: `id`'s Friends who aren't even Friendly with the leader. */
export function backers(w: World, c: Crowds, id: number): number[] {
  const t = c.of[id];
  const lead = c.leader.get(t);
  if (lead === undefined || lead === id) return [];
  return c.members.get(t)!.filter((m) => m !== id && m !== lead && isFriend(w, m, id) && bond(w, m, lead) < LEVEL.friendly);
}

/** A table nobody usually sits at, for a new crowd. */
function freeTable(w: World, spots: number): number {
  const used = new Set(usualTables(w));
  for (const table of crowds(w).members.keys()) used.add(table);
  for (let t = 0; t < spots; t++) if (!used.has(t)) return t;
  return -1;
}

/**
 * Rule 6: `id` and their backers move to a free table: a new crowd from today. The old leader's Bond with
 * each of them drops. Returns false if there's no free table or not enough backers.
 */
export function splitOff(w: World, id: number, who: number[], spots: number): boolean {
  const c = crowds(w);
  const lead = c.leader.get(c.of[id]);
  if (lead === undefined || who.length < CROWD.splitBackers) return false;
  const t = freeTable(w, spots);
  if (t < 0) return false;
  const movers = [id, ...who];
  for (const day of lunchHistory.get(w) ?? []) for (const m of movers) day[m] = t;
  for (const m of movers) usualTables(w)[m] = t;
  const fx = noEffects();
  for (const m of movers) fx.bond.push({ a: lead, b: m, d: CROWD.splitBond });
  applyEffects(w, fx, id, [lead, ...movers]);
  cache.delete(w);
  // Whoever split off leads the new crowd.
  crowds(w).leader.set(t, id);
  w.tally.set('splits', (w.tally.get('splits') ?? 0) + 1);
  return true;
}

/** Off-screen, each Sunday: a status-hungry student with enough backers may take them to a new table. */
export function offscreenSplits(w: World, spots: number, skip: number[] = []) {
  for (let id = 0; id < w.n; id++) {
    // Crowds change after each split, so look them up fresh.
    const c = crowds(w);
    if (skip.includes(id) || c.of[id] < 0) continue;
    const drive = w.people[id].personality.statusDrive;
    const who = backers(w, c, id).filter((b) => !skip.includes(b));
    if (drive && who.length >= CROWD.splitBackers && w.rng.chance(drive * CROWD.splitChancePerDrive)) splitOff(w, id, who, spots);
  }
}
