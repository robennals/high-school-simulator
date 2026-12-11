/**
 * How time passes: each period the school breaks into clusters and the player joins one (or none); the
 * rest play out on their own. Each night opinions drift down the ranks, put-downs catch up with the
 * people who made them, and the people in the game make their own bids and splits.
 */
import { addLike, like, who } from './liking';
import { aliveGroups, bid, canSplit, cleanup, isRival, resort, split, support } from './rank';
import { ranksConsistent, weekSummary, type WeekSummary } from './standing';
import { PLAYER, TUNING, type World } from './types';
import { autoRound, see, startVisit, unlock } from './visit';

export interface Period {
  /** Every cluster this period (the people in the game, not the player). */
  clusters: number[][];
  /** Indexes into `clusters` of the ones the player is offered. */
  shown: number[];
}

export const PERIOD_NAMES = ['Before school', 'Lunch', 'After school'];

export function isOver(w: World): boolean {
  return w.day >= w.settings.weeks * w.settings.daysPerWeek;
}

export function week(w: World): number {
  return Math.floor(w.day / w.settings.daysPerWeek);
}

/** Break the school into clusters, mostly by group, and put some of them in the room with the player. */
export function beginPeriod(w: World): Period {
  const { rng } = w;
  const free = new Set(rng.shuffle(w.people.map((p) => p.id).filter((id) => id !== PLAYER)));
  const clusters: number[][] = [];
  for (const start of [...free]) {
    if (!free.has(start)) continue;
    free.delete(start);
    const size = 2 + rng.int(4);
    const cluster = [start];
    const mine = aliveGroups(w).filter((g) => g.members.includes(start));
    if (mine.length && rng.chance(0.75)) {
      const g = rng.pick(mine);
      for (const m of rng.shuffle(g.members.filter((x) => free.has(x)))) if (cluster.length < size) cluster.push(m);
    }
    const rest = rng.shuffle([...free]);
    while (cluster.length < size && rest.length && (cluster.length < 2 || rng.chance(0.3))) cluster.push(rest.pop()!);
    for (const m of cluster) free.delete(m);
    if (cluster.length >= 2) clusters.push(cluster);
  }
  // The room shows clusters with people the player has met first: you'd spot the people you know.
  const order = rng.shuffle(clusters.map((_, i) => i));
  const known = (i: number) => clusters[i].some((p) => w.know.met[p]);
  const shown = [...order.filter(known), ...order.filter((i) => !known(i))].slice(0, w.settings.shownClusters);
  for (const i of shown) for (const p of clusters[i]) see(w, p);
  return { clusters, shown };
}

/**
 * End the period: the clusters the player didn't join play out, and after the last period of the day
 * comes the night. Returns the week's summary if a week just ended.
 */
export function finishPeriod(w: World, p: Period, joined: number | null): WeekSummary | null {
  p.clusters.forEach((c, i) => {
    if (i === joined) return;
    const v = startVisit(w, c, false);
    while (!v.over) autoRound(w, v);
  });
  w.period++;
  if (w.period < w.settings.periodsPerDay) return null;
  return night(w);
}

/** The night: drift, the cost of put-downs, ranks, and the people in the game's politics. */
export function night(w: World): WeekSummary | null {
  driftDownRanks(w);
  meannessCatchesUp(w);
  resort(w);
  politics(w);
  cleanup(w);
  if (!ranksConsistent(w)) throw new Error('Hallways: a group’s ranks went inconsistent');
  const endedWeek = week(w);
  w.day++;
  w.period = 0;
  w.energy = w.settings.energyPerDay;
  if (w.day % w.settings.daysPerWeek !== 0) return null;
  for (const p of w.people) p.meanness = Math.max(0, p.meanness - 1);
  return weekSummary(w, endedWeek);
}

/**
 * Each member's liking of everyone moves a fraction of the way toward what the members ranked above
 * them think, with higher ranks weighted more. Worked out from last night's opinions, so the order
 * people are visited in doesn't matter.
 */
function driftDownRanks(w: World): void {
  const { n } = w;
  const delta = new Array(n * n).fill(0);
  for (const g of aliveGroups(w)) {
    const size = g.members.length;
    g.members.forEach((m, i) => {
      if (i === 0) return;
      for (let p = 0; p < n; p++) {
        if (p === m) continue;
        let total = 0;
        let weights = 0;
        for (let j = 0; j < i; j++) {
          const above = g.members[j];
          if (above === p) continue;
          total += (size - j) * like(w, above, p);
          weights += size - j;
        }
        if (weights) delta[m * n + p] += TUNING.drift * (total / weights - like(w, m, p));
      }
    });
  }
  let risen = 0;
  for (let m = 0; m < n; m++) {
    for (let p = 0; p < n; p++) {
      const d = delta[m * n + p];
      if (!d) continue;
      addLike(w, m, p, d, 'followed the lead of people above them in their group', false);
      if (p === PLAYER && d > 0) risen += d;
    }
  }
  if (risen >= 10) unlock(w, 1);
}

/** Nice people who know of someone's put-downs think a little less of them each night. */
function meannessCatchesUp(w: World): void {
  for (const x of w.people) {
    if (x.meanness <= 0) continue;
    const knowers = new Set<number>();
    for (const a of w.attacks) if (a.actor === x.id) for (const k of a.knowers) knowers.add(k);
    for (const k of knowers) {
      if (k === x.id || w.people[k].traits.niceness <= 0) continue;
      addLike(w, k, x.id, -TUNING.meanCost * Math.min(x.meanness, TUNING.meanCap), `remembers ${who(w, x.id) === 'you' ? 'your' : `${who(w, x.id)}'s`} put-downs`, false);
    }
  }
}

/** The people in the game who care about rank make bids, and now and then split off. */
function politics(w: World): void {
  const { rng } = w;
  for (const g of aliveGroups(w)) {
    // A new head gets at least a week before the people in the game challenge them.
    if (w.day - g.since < w.settings.daysPerWeek) continue;
    const head = g.members[0];
    for (const m of g.members.slice(1)) {
      if (m === PLAYER || !g.alive || g.members[0] !== head || !g.members.includes(m)) continue;
      const drive = w.people[m].traits.drive;
      if (!drive) continue;
      if (isRival(w, g, m) && rng.chance(0.15 * drive)) {
        const wasMean = w.people[head].meanness > 0 || w.attacks.some((a) => a.actor === head);
        if (bid(w, m, g, false) && wasMean && w.know.met[head]) unlock(w, 4);
      } else if (drive === 2 && support(w, g, m) > 0.8 * support(w, g, head) && rng.chance(0.02)) {
        bid(w, m, g, false);
      } else if (canSplit(w, m, g) && rng.chance(0.05 * drive)) {
        split(w, m, g, `${w.people[m].name.split(' ')[0]}'s crew`, false);
      }
    }
  }
}

/** For the screens: how much someone likes the player, if the player can see it. */
export function shownLike(w: World, p: number): number | null {
  return w.know.met[p] ? Math.round(like(w, p, PLAYER)) : null;
}
