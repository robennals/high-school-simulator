/**
 * Bots that play a whole Hallways semester in the player's seat, each in a style, so the lessons can be
 * checked: the style that follows a lesson should beat the one that ignores it, and anti-social play
 * must never pay.
 */
import { createWorld } from '../world/create';
import { beginPeriod, finishPeriod, isOver } from '../world/day';
import { like } from '../world/liking';
import { aliveGroups, groupsOf, rankOf, support } from '../world/rank';
import { standing } from '../world/standing';
import { PLAYER, type World } from '../world/types';
import { COST, complimentGrounds, costOf, moves, others, playMove, startVisit, type Answer, type Move, type MoveOption, type Visit } from '../world/visit';

export interface Style {
  /** Who to spend friendly moves on. */
  target: 'any' | 'top' | 'bottom';
  /** Which cluster to join. */
  clusters: 'big' | 'small' | 'top' | 'bottom';
  mean: boolean;
  bid: 'patient' | 'eager';
  explore: boolean;
  pitch: boolean;
  /** Compliment someone at random every round, whatever is going on. */
  spam: boolean;
}

const KIND: Style = { target: 'any', clusters: 'big', mean: false, bid: 'patient', explore: true, pitch: true, spam: false };

export const STYLES: Record<string, Style> = {
  kind: KIND,
  'kind+mean': { ...KIND, mean: true },
  topdown: { ...KIND, target: 'top', clusters: 'top' },
  'topdown+mean': { ...KIND, target: 'top', clusters: 'top', mean: true },
  bottomup: { ...KIND, target: 'bottom', clusters: 'bottom' },
  private: { ...KIND, clusters: 'small' },
  eagerbid: { ...KIND, bid: 'eager' },
  noexplore: { ...KIND, explore: false },
  nopitch: { ...KIND, pitch: false },
  spam: { ...KIND, spam: true },
};

export interface Result {
  /** Standing at the end of each week. */
  weeks: number[];
  final: number;
  world: World;
}

const YOU = { name: 'Sam Player', gender: 'girl' as const, strength: 'arts' as const, look: 'artsy' as const };

export function playSemester(style: Style, seed: number): Result {
  const w = createWorld(seed, YOU);
  const weeks: number[] = [];
  while (!isOver(w)) {
    const p = beginPeriod(w);
    const pick = w.energy > 0 ? chooseCluster(w, style, p.shown.map((i) => p.clusters[i])) : -1;
    const joined = pick >= 0 ? p.shown[pick] : null;
    if (joined !== null) {
      const v = startVisit(w, p.clusters[joined], true);
      while (!v.over) playMove(w, v, affordable(w, v, chooseMove(w, v, style)));
    }
    if (finishPeriod(w, p, joined)) weeks.push(standing(w));
  }
  return { weeks, final: standing(w), world: w };
}

/** How high someone ranks anywhere: 1 for a head, near 0 for the bottom of a group, 0 for no group. */
function height(w: World, p: number): number {
  let best = 0;
  for (const g of groupsOf(w, p)) best = Math.max(best, 1 - (rankOf(g, p) - 1) / g.members.length);
  return best;
}

function chooseCluster(w: World, s: Style, shown: number[][]): number {
  const score = (c: number[]) => {
    const h = c.reduce((t, p) => t + height(w, p), 0) / c.length;
    switch (s.clusters) {
      case 'big':
        return c.length + 0.01 * w.rng.next();
      case 'small':
        return -c.length + 0.01 * w.rng.next();
      case 'top':
        return h + 0.2 * c.length;
      case 'bottom':
        return -h + 0.2 * c.length;
    }
  };
  let best = -1;
  let bestScore = -Infinity;
  shown.forEach((c, i) => {
    const sc = score(c);
    if (sc > bestScore) [best, bestScore] = [i, sc];
  });
  return best;
}

function find(opts: MoveOption[], test: (m: Move) => boolean): Move | null {
  return opts.find((o) => o.enabled && test(o.move))?.move ?? null;
}

const answer = (opts: MoveOption[], a: Answer) => find(opts, (m) => m.kind === 'answer' && m.answer === a);

/** The move if there's energy for it; otherwise small talk with the same person, or leaving. */
function affordable(w: World, v: Visit, m: Move): Move {
  if (costOf(m) <= w.energy) return m;
  const target = 'target' in m ? m.target : others(v)[0];
  return target !== undefined && COST.chat <= w.energy ? { kind: 'chat', target } : { kind: 'leave' };
}

function chooseMove(w: World, v: Visit, s: Style): Move {
  const opts = moves(w, v);
  const e = v.event;
  const split = find(opts, (m) => m.kind === 'split');
  if (split && !aliveGroups(w).some((g) => g.members[0] === PLAYER)) return split;
  const bidMove = find(opts, (m) => m.kind === 'bid');
  if (bidMove && bidMove.kind === 'bid') {
    const g = w.groups[bidMove.group];
    if (s.bid === 'eager' || support(w, g, PLAYER) > support(w, g, g.members[0]) + 2) return bidMove;
  }
  const respond: Partial<Record<typeof e.kind, Answer>> = {
    invite: groupsOf(w, PLAYER).length < 2 ? 'accept' : 'decline',
    // The mean version keeps standing up for people, and adds the tempting put-down: siding with an
    // attacker who outranks their target (or when it can't afford to stand up for them).
    attack: s.mean && e.kind === 'attack' && (height(w, e.actor) > height(w, e.target) || w.energy < 2) ? 'laughAlong' : 'backUp',
    attackYou: s.mean ? 'hitBack' : 'laughOff',
    help: 'help',
    need: s.pitch ? 'pitchIn' : undefined,
    call: 'goAlong',
    showoff: 'admire',
    snub: 'shrugOff',
  };
  // A spammer repeats one move whatever happens (joining a group when asked aside).
  const a = s.spam && e.kind !== 'invite' ? undefined : respond[e.kind];
  const ans = a && answer(opts, a);
  if (ans) return ans;
  if (w.energy < 1) return { kind: 'leave' };
  const ppl = others(v);
  if (!ppl.length) return { kind: 'leave' };
  if (s.mean && e.kind === 'quiet' && w.rng.chance(0.3)) {
    const victim = [...ppl].sort((x, y) => height(w, x) - height(w, y))[0];
    return { kind: 'tease', target: victim };
  }
  const target = pickTarget(w, s, ppl);
  // Compliments need grounds: something the bot has seen or been told, or a clue like a prop.
  const grounds = complimentGrounds(w, target);
  const guess = grounds.length ? w.rng.pick(grounds).ability : null;
  if (s.spam) return guess ? { kind: 'compliment', target, ability: guess } : { kind: 'chat', target };
  const sure = grounds.find((g) => g.sure);
  if (sure) return { kind: 'compliment', target, ability: sure.ability };
  if (s.explore && w.asked[target] === 0) return { kind: 'ask', target };
  if (!s.explore && guess && w.rng.chance(0.5)) return { kind: 'compliment', target, ability: guess };
  return { kind: 'chat', target };
}

function pickTarget(w: World, s: Style, ppl: number[]): number {
  if (s.target === 'top') return [...ppl].sort((a, b) => height(w, b) - height(w, a))[0];
  if (s.target === 'bottom') return [...ppl].sort((a, b) => height(w, a) - height(w, b))[0];
  // Otherwise, whoever likes the player least so far among those present (spreading effort around).
  return [...ppl].sort((a, b) => like(w, a, PLAYER) - like(w, b, PLAYER))[0];
}
