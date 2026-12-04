/**
 * Crowds (docs/design/crowds.md): the groups that sit together at lunch, as real units with a leader, a
 * pecking order inside, gatekeeping, loyalty, a reputation that rubs off, and the ways leaders get
 * replaced. Every rule here is one sentence in the rulebook.
 */
import { LEVEL } from '../cards/rules';
import { ACTIVITIES } from '../sim/content';
import { honesty } from './chemistry';
import type { World } from '../cards/types';
import { applyEffects, bond, deference, isFriend, noEffects } from '../cards/world';

export const CROWD = {
  /** Rule 1: a crowd's core is the people whose usual table it is: the one they sat at most over this many school days... */
  days: 10,
  /** ...and you're also part of any other crowd you sat with on at least this many of those days. */
  alsoDays: 2,
  /** ...if at least this many people usually sit there. */
  minSize: 3,
  /** Rule 3: a leader this Cool to you (Bond this or lower) keeps you out. */
  keepsOutAt: LEVEL.cool,
  /** Rule 6: you can split off with at least this many crowd-mates who are your Friends and not even Friendly with the leader... */
  splitBackers: 2,
  /** ...and the leader's Bond with each of you drops by this much. */
  splitBond: -2,
  /** Rule 8: sit with your main crowd fewer than this many days of the week, and its leader's Bond with you... */
  loyalDays: 3,
  /** ...changes by this much. */
  driftBond: -1,
  /** Off-screen: an eligible status-hungry student splits off on a Sunday with this chance per point of drive. */
  splitChancePerDrive: 0.03,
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

// ---------------------------------------------------------------- crowd news

/** What happened to the crowds this week, in words, for the Sunday report. */
const news = new WeakMap<World, string[]>();
const nameOf = (w: World, id: number) => w.people[id].name;
/** An activity's name ("boys soccer"). */
export const activityName = (id: string) => ACTIVITIES.find((a) => a.id === id)?.name ?? id;
function report(w: World, line: string) {
  news.set(w, [...(news.get(w) ?? []), line]);
}
/** This week's crowd news, and start a new week. */
export function takeNews(w: World): string[] {
  const out = news.get(w) ?? [];
  news.set(w, []);
  return out;
}

// ---------------------------------------------------------------- the crowds

export interface Crowds {
  /** Each person's main crowd (a table number): the one whose core they're in, or −1. */
  of: Int16Array;
  /** Each crowd's core: the people whose usual table it is. */
  members: Map<number, number[]>;
  leader: Map<number, number>;
  /** Other crowds each person sits with some days (rule 1). */
  also: Map<number, number[]>;
  /** Each crowd's floaters: people from other crowds who sit with it some days. */
  around: Map<number, number[]>;
}

/** All the crowds someone is part of: their main crowd first, then any they sit with some days. */
export function crowdsOf(c: Crowds, id: number): number[] {
  return c.of[id] >= 0 ? [c.of[id], ...(c.also.get(id) ?? [])] : (c.also.get(id) ?? []);
}

/** Everyone in a crowd: its core and its floaters. */
export function everyoneIn(c: Crowds, table: number): number[] {
  return [...(c.members.get(table) ?? []), ...(c.around.get(table) ?? [])];
}

const cache = new WeakMap<World, Crowds>();
/**
 * Who leads (rule 2), held like a title: a leader keeps it wherever the crowd sits, and through a day away,
 * until they're beaten in front of the crowd — or two crowds merge and the other leader is given way to more.
 */
const titles = new WeakMap<World, Set<number>>();
const titlesOf = (w: World) => {
  let t = titles.get(w);
  if (!t) titles.set(w, (t = new Set()));
  return t;
};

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
  // A crowd is led by the leader in it; if two leaders are in it (crowds merged), whoever it gives way to
  // more keeps the title; a crowd with no leader gets one: whoever it gives way to most.
  const held = titlesOf(w);
  // Someone who no longer has a crowd no longer leads one.
  for (const m of held) if (of[m] < 0) held.delete(m);
  const leader = new Map<number, number>();
  for (const [t, ids] of members) {
    const in_ = ids.filter((m) => held.has(m));
    const lead = in_.length ? leaderOf(w, ids, in_) : leaderOf(w, ids);
    for (const m of in_)
      if (m !== lead) {
        held.delete(m);
        // Crowds take the first week to settle; after that, a merge is news.
        if (w.day >= 7) report(w, `${nameOf(w, m)}’s crowd merged into ${nameOf(w, lead)}’s, and ${nameOf(w, lead)} leads it.`);
      }
    held.add(lead);
    leader.set(t, lead);
  }
  // Floaters: anyone who sat with another crowd on enough of these days is part of it too.
  const also = new Map<number, number[]>();
  const around = new Map<number, number[]>();
  for (let id = 0; id < w.n; id++) {
    const counts = new Map<number, number>();
    for (const day of hist) if (day[id] >= 0 && day[id] !== of[id] && members.has(day[id])) counts.set(day[id], (counts.get(day[id]) ?? 0) + 1);
    for (const [t, n] of counts)
      if (n >= CROWD.alsoDays) {
        also.set(id, [...(also.get(id) ?? []), t]);
        around.set(t, [...(around.get(t) ?? []), id]);
      }
  }
  const c = { of, members, leader, also, around };
  cache.set(w, c);
  return c;
}

/** How much the rest of a crowd gives way to `id`, in total. */
function given(w: World, ids: number[], id: number): number {
  return ids.reduce((s, o) => (o === id ? s : s + deference(w, o, id)), 0);
}

/** Rule 2: of `among` (by default everyone in the crowd), the one the crowd gives way to most (ties: higher on the ladder). */
export function leaderOf(w: World, ids: number[], among = ids): number {
  return among.reduce((a, b) => (given(w, ids, b) > given(w, ids, a) || (given(w, ids, b) === given(w, ids, a) && w.rank[b] > w.rank[a]) ? b : a));
}

/**
 * Rule 2: beat your crowd's leader in a contest in front of the crowd, when the crowd already gives way to
 * you at least as much as to them, and you lead it now. Call after the contest, with everyone who saw it.
 */
export function contestWon(w: World, winner: number, loser: number, watchers: number[]) {
  const team = [...teams(w).values()].find((tm) => tm.leader === loser && tm.members.includes(winner));
  if (team) {
    const saw = team.members.filter((m) => m !== winner && m !== loser && watchers.includes(m)).length;
    if (saw >= CROWD.minSize - 1 && given(w, team.members, winner) >= given(w, team.members, loser)) {
      teamLeaders.get(w)!.set(team.activity, winner);
      report(w, `${nameOf(w, winner)} took over ${activityName(team.activity)} from ${nameOf(w, loser)}.`);
      w.tally.set('takeovers', (w.tally.get('takeovers') ?? 0) + 1);
    }
  }
  const c = crowds(w);
  const t = c.of[winner];
  if (t < 0 || c.of[loser] !== t || c.leader.get(t) !== loser) return;
  const crowd = c.members.get(t)!;
  // In front of the crowd: most of the rest of it saw.
  const saw = crowd.filter((m) => m !== winner && m !== loser && watchers.includes(m)).length;
  if (saw * 2 < crowd.length - 2 || given(w, crowd, winner) < given(w, crowd, loser)) return;
  c.leader.set(t, winner);
  titlesOf(w).delete(loser);
  titlesOf(w).add(winner);
  report(w, `${nameOf(w, winner)} took over ${nameOf(w, loser)}’s crowd, in front of everyone.`);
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
  return lead === undefined || crowdsOf(c, joiner).includes(table) || bond(w, lead, joiner) > CROWD.keepsOutAt;
}

/**
 * Who a watcher sides with in a contest between `a` and `b`: +1 for a, −1 for b, 0 for neither.
 * Friends back friends; then a group (crowd or team) backs its own against outsiders (rule 4); otherwise
 * it's who they like and give way to more. Someone two-faced just backs whoever they give way to more.
 */
export function side(w: World, c: Crowds, watcher: number, a: number, b: number): number {
  // Someone two-faced backs whoever has the power, not their friends or their group.
  if (honesty(w, watcher) === 'two-faced') return Math.sign(deference(w, watcher, a) - deference(w, watcher, b));
  const fa = isFriend(w, watcher, a);
  const fb = isFriend(w, watcher, b);
  if (fa !== fb) return fa ? 1 : -1;
  const ga = shareGroup(w, c, watcher, a);
  const gb = shareGroup(w, c, watcher, b);
  if (ga !== gb) return ga ? 1 : -1;
  return Math.sign(bond(w, watcher, a) - bond(w, watcher, b) + deference(w, watcher, a) - deference(w, watcher, b));
}

/**
 * Rule 5, each Sunday: your strongest group's reputation rubs off on you. An outsider's Deference to you
 * moves 1 toward their Deference to that group's leader.
 */
export function crowdPull(w: World) {
  const fx = noEffects();
  for (let m = 0; m < w.n; m++) {
    const g = belongings(w, m)[0];
    if (!g || g.leader === m) continue;
    for (let o = 0; o < w.n; o++) {
      if (o === m || g.members.includes(o)) continue;
      fx.deference.push({ from: o, to: m, d: Math.sign(deference(w, o, g.leader) - deference(w, o, m)) });
    }
  }
  applyEffects(w, fx, -1, []);
}

/**
 * Rule 7: who'd come with `id` to start a new crowd: `id`'s Friends from any crowd who aren't even Friendly
 * with their own crowd's leader (or have no crowd), and don't lead a crowd themselves.
 */
export function backers(w: World, c: Crowds, id: number): number[] {
  if (c.leader.get(c.of[id]) === id) return [];
  const leaders = new Set(c.leader.values());
  const out: number[] = [];
  for (let m = 0; m < w.n; m++) {
    if (m === id || leaders.has(m) || !isFriend(w, m, id)) continue;
    const lead = c.leader.get(c.of[m]);
    if (lead === undefined || bond(w, m, lead) < LEVEL.friendly) out.push(m);
  }
  return out;
}

/**
 * Rule 8, each Sunday from week 2: loyalty. If you sat with your main crowd fewer than `loyalDays` of the
 * last 5 school days, its leader likes you a little less.
 */
export function loyalty(w: World) {
  // Crowds take the first week to form; loyalty starts counting after that.
  if (w.day < 7) return;
  const c = crowds(w);
  const fx = noEffects();
  for (let id = 0; id < w.n; id++) {
    const lead = c.leader.get(c.of[id]);
    if (lead === undefined || lead === id) continue;
    if (weekWith(w, id, c.of[id]) < CROWD.loyalDays) fx.bond.push({ a: lead, b: id, d: CROWD.driftBond, reaction: true });
  }
  applyEffects(w, fx, -1, []);
}

/** How many of the last 5 school days `id` sat at `table`. */
export function weekWith(w: World, id: number, table: number): number {
  return (lunchHistory.get(w) ?? []).slice(-5).filter((day) => day[id] === table).length;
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
  if (who.length < CROWD.splitBackers) return false;
  const t = freeTable(w, spots);
  if (t < 0) return false;
  const movers = [id, ...who];
  // Each mover's old leader takes it badly.
  const olds = movers.map((m) => c.leader.get(c.of[m]));
  const fx = noEffects();
  movers.forEach((m, i) => olds[i] !== undefined && olds[i] !== m && fx.bond.push({ a: olds[i]!, b: m, d: CROWD.splitBond }));
  for (const day of lunchHistory.get(w) ?? []) for (const m of movers) day[m] = t;
  for (const m of movers) usualTables(w)[m] = t;
  applyEffects(w, fx, id, movers);
  cache.delete(w);
  // Whoever started it leads the new crowd.
  titlesOf(w).add(id);
  const from = new Set(movers.map((m) => c.of[m]).filter((x) => x >= 0));
  report(w, `${nameOf(w, id)} started a new crowd with ${who.map((m) => nameOf(w, m)).join(' and ')}${from.size > 1 ? `, from ${from.size} different crowds` : ''}.`);
  w.tally.set('splits', (w.tally.get('splits') ?? 0) + 1);
  if (from.size > 1) w.tally.set('mixedSplits', (w.tally.get('mixedSplits') ?? 0) + 1);
  return true;
}

/** Off-screen, each Sunday: a status-hungry student with enough backers may take them to a new table. */
export function offscreenSplits(w: World, spots: number, skip: number[] = []) {
  for (let id = 0; id < w.n; id++) {
    // Crowds change after each split, so look them up fresh.
    const c = crowds(w);
    if (skip.includes(id)) continue;
    const drive = w.people[id].personality.statusDrive;
    const who = backers(w, c, id).filter((b) => !skip.includes(b));
    if (drive && who.length >= CROWD.splitBackers && w.rng.chance(drive * CROWD.splitChancePerDrive)) splitOff(w, id, who, spots);
  }
}

// ---------------------------------------------------------------- teams, and belonging to several groups

/** A team: everyone in the same after-school activity. Its leader is chosen and kept like a crowd's (rule 2). */
export interface Team {
  activity: string;
  members: number[];
  leader: number;
}

const teamLeaders = new WeakMap<World, Map<string, number>>();

export function teams(w: World): Map<string, Team> {
  const byActivity = new Map<string, number[]>();
  for (const p of w.people) if (p.activity) byActivity.set(p.activity, [...(byActivity.get(p.activity) ?? []), p.id]);
  let lead = teamLeaders.get(w);
  if (!lead) teamLeaders.set(w, (lead = new Map()));
  const out = new Map<string, Team>();
  for (const [activity, members] of byActivity) {
    if (members.length < CROWD.minSize) continue;
    const was = lead.get(activity);
    const leader = was !== undefined && members.includes(was) ? was : leaderOf(w, members);
    lead.set(activity, leader);
    out.set(activity, { activity, members, leader });
  }
  return out;
}

/**
 * How strongly you belong to a group: **core** with 2+ of your Friends in it, **regular** with 2+ people in
 * it who like you (Friendly or closer), otherwise **on the edge**.
 */
export type Strength = 'core' | 'regular' | 'edge';
export function strengthIn(w: World, id: number, members: number[]): Strength {
  const others = members.filter((m) => m !== id);
  if (others.filter((m) => isFriend(w, id, m)).length >= 2) return 'core';
  if (others.filter((m) => bond(w, id, m) >= LEVEL.friendly).length >= 2) return 'regular';
  return 'edge';
}

/** One group someone belongs to: their lunch crowd or their team. */
export interface Belonging {
  kind: 'crowd' | 'team';
  /** The crowd's table, or the team's activity. */
  key: number | string;
  members: number[];
  leader: number;
  strength: Strength;
  /** For a crowd: whether it's your main crowd (you're in its core) or one you sit with some days. */
  main?: boolean;
}

const RANK: Record<Strength, number> = { core: 2, regular: 1, edge: 0 };

/** Every group `id` belongs to, strongest first (your main crowd, then other crowds, then a team, when equally strong). */
export function belongings(w: World, id: number): Belonging[] {
  const out: Belonging[] = [];
  const c = crowds(w);
  for (const t of crowdsOf(c, id)) {
    const members = everyoneIn(c, t);
    out.push({ kind: 'crowd', key: t, members, leader: c.leader.get(t)!, strength: strengthIn(w, id, members), main: t === c.of[id] });
  }
  const act = w.people[id].activity;
  const team = act ? teams(w).get(act) : undefined;
  if (team) out.push({ kind: 'team', key: team.activity, members: team.members, leader: team.leader, strength: strengthIn(w, id, team.members) });
  return out.sort((a, b) => RANK[b.strength] - RANK[a.strength]);
}

/** Whether two people share a group: the same lunch crowd or the same team. */
export function shareGroup(w: World, c: Crowds, a: number, b: number): boolean {
  const bs = crowdsOf(c, b);
  if (crowdsOf(c, a).some((t) => bs.includes(t))) return true;
  const act = w.people[a].activity;
  return !!act && act === w.people[b].activity;
}
