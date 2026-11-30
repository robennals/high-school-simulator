/**
 * The board: what the other students do when the player isn't looking (docs/design/scenes.md). A simpler
 * game than the player's, played by dice and personality, on the same Bond and Deference by the same
 * rules — so the school keeps moving and the scenes have a living cast.
 */
import { BULLYING, CHALLENGE, LEVEL } from '../cards/rules';
import { newStory } from '../cards/convo';
import { SHOWS, applyEffects, bond, deference, isFriend, noEffects, together, outranks } from '../cards/world';
import type { World } from '../cards/types';

/** The dice the other students play by, all in one place. */
export const OFFSCREEN = {
  /** How strongly people go back to yesterday's lunch table. */
  usualTable: 6,
  /** Each day at a table, each pair gets closer on this or more on a d6 (casual: stops at Friendly, by the depth rule). */
  closerOn: 5,
  /** Friendly pairs (Bond 4+) have a real moment 1 day in this many: both open up, Bond +2. */
  deepOneIn: 12,
  /** Each day at a table, each student shows what they're good at 1 day in this many... */
  showOneIn: 8,
  /** ...and it lands on (their best ability) in 6; watchers who value that quality respect them 1 more. */
  /** A status-hungry student challenges a rival at the table: chance per day per point of drive (+1 if edgy). */
  challengePerDrive: 1 / 30,
  /** Rivals: not Friends, and within this many places in rank. */
  rivalWithin: 25,
  /** A tempted student (very status-hungry, not warm) puts down an out-group kid: chance per day. */
  putdownChance: 1 / 60,
} as const;

/**
 * Seat everyone but `skip` at `spots` groups of up to `cap`: people go where their Friends are if there's
 * room, otherwise where they like the people most (the pull grows with the square of Bond, so people keep
 * sitting together) and mostly with their own gender, with some chance.
 */
/** Where each person sat at lunch yesterday (−1 if nowhere), per world. */
const lunchHabit = new WeakMap<World, Int16Array>();
export function usualTables(w: World): Int16Array {
  let h = lunchHabit.get(w);
  if (!h) lunchHabit.set(w, (h = new Int16Array(w.n).fill(-1)));
  return h;
}

export function seat(w: World, spots: number, cap: number, skip: number[] = [], habit?: Int16Array): number[][] {
  const tables: number[][] = Array.from({ length: spots }, () => []);
  for (const id of w.rng.shuffle([...Array(w.n).keys()].filter((p) => !skip.includes(p)))) {
    const me = w.people[id];
    let scores = tables.map((t) => {
      if (t.length >= cap) return -Infinity;
      if (!t.length) return -0.4;
      let s = 0;
      // People keep sitting with the people they like: the pull grows with the square of Bond.
      for (const o of t) {
        const b = bond(w, id, o);
        s += (b > 0 ? (b * b) / 8 : b / 2) + (w.people[o].gender === me.gender ? 1.2 : 0);
      }
      return s / Math.sqrt(t.length) - 0.05 * t.length;
    });
    // Only one empty table counts as somewhere new (otherwise empty tables outvote every group)...
    const usual = habit && habit[id] >= 0 && tables[habit[id]].length < cap ? habit[id] : -1;
    const firstEmpty = tables.findIndex((t) => !t.length);
    scores = scores.map((s, i) => (!tables[i].length && i !== firstEmpty && i !== usual ? -Infinity : s));
    const withFriend = tables.map((t) => t.length < cap && t.some((o) => isFriend(w, id, o)));
    if (withFriend.some(Boolean)) scores = scores.map((s, i) => (withFriend[i] || i === usual ? s : -Infinity));
    // ...and habit: your usual table, if it has room.
    if (usual >= 0) scores[usual] = Math.max(scores[usual], 0) + OFFSCREEN.usualTable;
    const max = Math.max(...scores);
    const i = w.rng.weighted(scores.map((s) => (Number.isFinite(s) ? Math.exp((s - max) / 0.5) : 0)));
    tables[i].push(id);
    if (habit) habit[id] = i;
  }
  return tables.filter((t) => t.length);
}

/** One day of life at a table: getting closer, and now and then a status contest or a put-down. */
export function tableLife(w: World, table: number[]) {
  together(w, table);
  const fx = noEffects();
  for (let i = 0; i < table.length; i++)
    for (let j = i + 1; j < table.length; j++) {
      const [a, b] = [table[i], table[j]];
      if (bond(w, a, b) >= LEVEL.friendly && w.rng.int(OFFSCREEN.deepOneIn) === 0) {
        w.openedUp[a * w.n + b] = w.openedUp[b * w.n + a] = 1;
        fx.bond.push({ a, b, d: 2, deep: true });
      } else if (1 + w.rng.int(6) >= OFFSCREEN.closerOn) fx.bond.push({ a, b, d: 1 });
    }
  applyEffects(w, fx, -1, table);
  for (const me of table) show(w, table, me);
  for (const me of table) challenge(w, table, me);
  putdown(w, table);
}

/** Prestige: now and then someone shows what they're good at, and the people who value it respect them more. */
function show(w: World, table: number[], me: number) {
  if (w.rng.int(OFFSCREEN.showOneIn)) return;
  const ab = w.people[me].abilities;
  const best = (Object.keys(ab) as (keyof typeof ab)[]).reduce((x, y) => (ab[y] > ab[x] ? y : x));
  if (!w.rng.chance(ab[best] / 6)) return;
  const fx = noEffects();
  for (const l of table) if (l !== me && w.people[l].personality.admires.includes(SHOWS[best])) fx.respect.push({ from: l, to: me, d: 1 });
  applyEffects(w, fx, me, table);
}

/** A status-hungry student takes on a rival near their rank; the room decides who wins. */
function challenge(w: World, table: number[], me: number) {
  const T = w.people[me].personality;
  const drive = T.statusDrive + (T.A === -1 ? 1 : 0);
  if (!drive || !w.rng.chance(drive * OFFSCREEN.challengePerDrive)) return;
  const rivals = table.filter((o) => o !== me && !isFriend(w, me, o) && Math.abs(w.rank[o] - w.rank[me]) <= OFFSCREEN.rivalWithin);
  if (!rivals.length) return;
  const rival = rivals.reduce((a, b) => (Math.abs(w.rank[b] - w.rank[me]) < Math.abs(w.rank[a] - w.rank[me]) ? b : a));
  // The room: 3 in 6, +1 for each watcher on my side, −1 for each on theirs.
  let n = 3;
  for (const l of table) {
    if (l === me || l === rival) continue;
    n += Math.sign(bond(w, l, me) - bond(w, l, rival) + deference(w, l, me) - deference(w, l, rival));
  }
  const won = w.rng.chance(Math.min(5, Math.max(1, n)) / 6);
  const [winner, loser] = won ? [me, rival] : [rival, me];
  const out = noEffects();
  out.deference.push({ from: loser, to: winner, d: CHALLENGE.winBy }, { from: winner, to: loser, d: -CHALLENGE.winBy });
  for (const l of table) if (l !== winner && l !== loser) out.deference.push({ from: l, to: winner, d: CHALLENGE.winBy }, { from: l, to: loser, d: -CHALLENGE.winBy });
  out.bond.push({ a: me, b: rival, d: -1 });
  applyEffects(w, out, me, table);
  w.tally.set('offscreenChallenges', (w.tally.get('offscreenChallenges') ?? 0) + 1);
}

/** A tempted student puts down someone at the table with no Friend there (an out-group kid). */
function putdown(w: World, table: number[]) {
  const bully = table.find((p) => w.people[p].personality.statusDrive === 2 && w.people[p].personality.A !== 1);
  if (bully === undefined || !w.rng.chance(OFFSCREEN.putdownChance)) return;
  const victims = table.filter((v) => v !== bully && !table.some((o) => o !== v && isFriend(w, o, v)) && !outranks(w, bully, v));
  if (!victims.length) return;
  const victim = w.rng.pick(victims);
  const fx = noEffects();
  fx.bond.push({ a: bully, b: victim, d: BULLYING.victimBond });
  for (const l of table) {
    if (l === bully || l === victim) continue;
    fx.deference.push({ from: l, to: bully, d: BULLYING.watchersDeference });
    if (bond(w, l, victim) >= LEVEL.friendly) fx.bond.push({ a: bully, b: l, d: BULLYING.bystanderBond, reaction: true });
  }
  applyEffects(w, fx, bully, table);
  const s = newStory(w, 'putdown', bully, victim, true, true);
  for (const p of table) w.people[p].stories.add(s.id);
  w.putdowns.push({ day: w.day, bully, target: victim, bullyStanding: w.standing[bully], intervened: false, stopped: false });
}
