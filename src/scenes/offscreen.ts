/**
 * The board: what the other students do when the player isn't looking (docs/design/scenes.md). A simpler
 * game than the player's, played by dice and personality, on the same Bond and Deference by the same
 * rules — so the school keeps moving and the scenes have a living cast.
 */
import { BULLYING, CHALLENGE, LEVEL } from '../cards/rules';
import { newStory } from '../cards/convo';
import { SHOWS, applyEffects, bond, deference, isFriend, noEffects, together, outranks } from '../cards/world';
import type { World } from '../cards/types';
import { CHEMISTRY, chemistry } from './chemistry';
import { recomputeStanding, weekly } from '../cards/school';
import { contestWon, crowdPull, crowds, crowdsOf, letsIn, loyalty, offscreenSplits, side, teams, usualTables } from './crowds';

export { usualTables };

/** The dice the other students play by, all in one place. */
export const OFFSCREEN = {
  /** How strongly people go back to yesterday's lunch table. */
  usualTable: 6,
  /** Each day at a table, each pair gets closer on this minus their chemistry, or more, on a d6 (casual: stops at Friendly, by the depth rule). */
  closerOn: 6,
  /** Friendly pairs (Bond 4+) with chemistry 0 or more have a real moment (1 + chemistry) days in this many: both open up, Bond +2. */
  deepOneIn: 30,
  /** Each day at a table, each student shows what they're good at 1 day in this many... */
  showOneIn: 8,
  /** ...and it lands on (their best ability) in 6; watchers who value that quality respect them 1 more. */
  /** A status-hungry student challenges a rival at the table: chance per day per point of drive (+1 if edgy). */
  challengePerDrive: 1 / 30,
  /** How strongly people go to another crowd they sit with some days. */
  otherCrowdTable: 3,
  /** How strongly people want to sit where their crowd's leader is sitting. */
  followLeader: 3,
  /** Taking on your own crowd's leader is rarer: this share of the usual chance, and only for the very status-hungry. */
  leaderChallengeShare: 0.25,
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
export function seat(w: World, spots: number, cap: number, skip: number[] = [], habit?: Int16Array): number[][] {
  const tables: number[][] = Array.from({ length: spots }, () => []);
  const c = crowds(w);
  for (const id of w.rng.shuffle([...Array(w.n).keys()].filter((p) => !skip.includes(p)))) {
    const me = w.people[id];
    const mine = crowdsOf(c, id);
    let scores = tables.map((t) => {
      if (t.length >= cap) return -Infinity;
      // Eating alone: fine for the reserved, a last resort for the outgoing.
      if (!t.length) return me.personality.E === -1 ? 0.3 : me.personality.E === 1 ? -1 : -0.4;
      let s = 0;
      // People keep sitting with the people they like: the pull grows with the square of Bond.
      for (const o of t) {
        const b = bond(w, id, o);
        s += (b > 0 ? (b * b) / 8 : b / 2) + (w.people[o].gender === me.gender ? 1.2 : 0);
        // ...and a crowd sits where its leader sits.
        if (mine.some((t) => o === c.leader.get(t))) s += OFFSCREEN.followLeader;
      }
      return s / Math.sqrt(t.length) - 0.05 * t.length;
    });
    // A crowd's leader can keep you out (crowd rule 3).
    scores = scores.map((sc, i) => (letsIn(w, c, i, id) ? sc : -Infinity));
    // Home: every one of your crowds' tables that has room (or yesterday's table, if you have no crowd).
    // Which one you pick depends on who's there and where there's a chair.
    const homes = (mine.length ? mine : habit && habit[id] >= 0 ? [habit[id]] : []).filter((t) => tables[t].length < cap);
    // Only one empty table counts as somewhere new (otherwise empty tables outvote every group)...
    const firstEmpty = tables.findIndex((t) => !t.length);
    scores = scores.map((s, i) => (!tables[i].length && i !== firstEmpty && !homes.includes(i) ? -Infinity : s));
    const withFriend = tables.map((t) => t.length < cap && t.some((o) => isFriend(w, id, o)));
    if (withFriend.some(Boolean)) scores = scores.map((s, i) => (withFriend[i] || homes.includes(i) ? s : -Infinity));
    // ...and habit pulls you home: hardest to your main crowd's table.
    for (const t of homes) scores[t] = Math.max(scores[t], 0) + (t === homes[0] ? OFFSCREEN.usualTable : OFFSCREEN.otherCrowdTable);
    const max = Math.max(...scores);
    const i = w.rng.weighted(scores.map((s) => (Number.isFinite(s) ? Math.exp((s - max) / 0.5) : 0)));
    tables[i].push(id);
    if (habit) habit[id] = i;
  }
  return tables.filter((t) => t.length);
}

/**
 * One day of life at a table: getting closer, showing what you're good at, and now and then a status
 * contest or a put-down. The player (`player`) rolls the same dice for getting closer and showing their
 * skills, but contests and put-downs happen to them as scenes, where they choose.
 */
export function tableLife(w: World, table: number[], player = -1) {
  together(w, table);
  const fx = noEffects();
  for (let i = 0; i < table.length; i++)
    for (let j = i + 1; j < table.length; j++) {
      const [a, b] = [table[i], table[j]];
      // Chemistry sets the pace: closer on (closerOn − chemistry) or more, and real moments only with
      // some chemistry, more often the more there is.
      const chem = chemistry(w, a, b);
      if (bond(w, a, b) >= LEVEL.friendly && chem >= CHEMISTRY.friendsFrom && w.rng.int(OFFSCREEN.deepOneIn) <= chem) {
        w.openedUp[a * w.n + b] = w.openedUp[b * w.n + a] = 1;
        fx.bond.push({ a, b, d: 2, deep: true });
      } else if (1 + w.rng.int(6) >= OFFSCREEN.closerOn - chem) fx.bond.push({ a, b, d: 1 });
    }
  applyEffects(w, fx, -1, table);
  for (const me of table) show(w, table, me);
  const others = table.filter((p) => p !== player);
  for (const me of others) challenge(w, others, me);
  putdown(w, others);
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
  const c = crowds(w);
  // You only take on your own crowd's leader with most of the crowd behind you (a coalition).
  const backed = (o: number) => {
    if (c.of[me] < 0 || c.of[o] !== c.of[me] || c.leader.get(c.of[me]) !== o) return true;
    if (T.statusDrive < 2 || !w.rng.chance(OFFSCREEN.leaderChallengeShare)) return false;
    const others = table.filter((l) => l !== me && l !== o && c.of[l] === c.of[me]);
    return others.filter((l) => side(w, c, l, me, o) > 0).length * 2 > others.length;
  };
  // A leader doesn't need to pick fights inside their own crowd (aggression drops off at the top).
  const leads = c.of[me] >= 0 && c.leader.get(c.of[me]) === me;
  const rivals = table.filter((o) => o !== me && !isFriend(w, me, o) && Math.abs(w.rank[o] - w.rank[me]) <= OFFSCREEN.rivalWithin && !(leads && c.of[o] === c.of[me]) && backed(o));
  if (!rivals.length) return;
  const rival = rivals.reduce((a, b) => (Math.abs(w.rank[b] - w.rank[me]) < Math.abs(w.rank[a] - w.rank[me]) ? b : a));
  // The room: 3 in 6, +1 for each watcher on my side, −1 for each on theirs (friends, then crowds, then liking).
  let n = 3;
  for (const l of table) if (l !== me && l !== rival) n += side(w, c, l, me, rival);
  const won = w.rng.chance(Math.min(5, Math.max(1, n)) / 6);
  const [winner, loser] = won ? [me, rival] : [rival, me];
  const out = noEffects();
  out.deference.push({ from: loser, to: winner, d: CHALLENGE.winBy }, { from: winner, to: loser, d: -CHALLENGE.winBy });
  for (const l of table) if (l !== winner && l !== loser) out.deference.push({ from: l, to: winner, d: CHALLENGE.winBy }, { from: l, to: loser, d: -CHALLENGE.winBy });
  out.bond.push({ a: me, b: rival, d: -1 });
  applyEffects(w, out, me, table);
  contestWon(w, winner, loser, table);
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

/** How many lunch tables there are. */
export const lunchTables = (w: World) => Math.ceil(w.n / 7);

/** One school day off-screen for everyone but `skip`: lunch, and the crowds remember where people sat. */
export function offscreenLunch(w: World, skip: number[] = []): number[][] {
  const tables = seat(w, lunchTables(w), 8, skip, usualTables(w));
  for (const t of tables) tableLife(w, t);
  return tables;
}

/**
 * After school, Monday to Thursday: each team practices in small groups, with the same dice as a lunch
 * table. The player (`player`), if on a team, practices in one of the groups, without off-screen contests.
 * Returns the player's teammates in that group.
 */
export function practice(w: World, player = -1): number[] {
  let mine: number[] = [];
  for (const team of teams(w).values()) {
    const ids = w.rng.shuffle([...team.members]);
    for (let i = 0; i < ids.length; i += 6) {
      const group = ids.slice(i, i + 6);
      tableLife(w, group, player);
      if (group.includes(player)) mine = group.filter((p) => p !== player);
    }
  }
  return mine;
}

/** Sunday: the school's weekly rules, then crowd reputations rub off (crowd rule 5), then any splits (rule 6). */
export function sunday(w: World, skip: number[] = []) {
  weekly(w);
  crowdPull(w);
  loyalty(w);
  offscreenSplits(w, lunchTables(w), skip);
  recomputeStanding(w);
}
