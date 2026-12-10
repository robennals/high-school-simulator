/**
 * What the player knows about other students: the fog of war. At first you know only what people wear
 * (and their names, which you hear everywhere). The rest you find out by watching:
 *
 * - **Personality:** once you've heard them say something.
 * - **Popularity:** once you've seen someone else respond to them, or say something to them. It's
 *   remembered as it was then, so it can go out of date.
 * - **Who likes whom:** when you see two people talk to each other (how they get on, as it was then),
 *   and from gossip you hear (which can be wrong: a rumor is somebody's claim, not the truth).
 *
 * How someone feels about *you* you always know once you've met: you can feel it.
 */
import { LEVEL } from '../cards/rules';
import type { Person, Story, World } from '../cards/types';

/** One thing the player knows about how `a` feels about `b`. */
export interface Tie {
  /** Their Bond as it was when the player found out. */
  bond: number;
  day: number;
  /** Saw them together, or heard it as gossip. */
  how: 'saw' | 'heard';
}

export interface Knowledge {
  /** People whose personality the player has seen (they've heard them talk). */
  personality: Set<number>;
  /** Popularity the player has seen, as it was then. */
  popularity: Map<number, { stars: number; day: number }>;
  /** What the player has seen or heard of how people feel about each other: a → b → tie. */
  ties: Map<number, Map<number, Tie>>;
}

export function noKnowledge(): Knowledge {
  return { personality: new Set(), popularity: new Map(), ties: new Map() };
}

/** Note how `a` feels about `b`, replacing anything older. */
export function noteTie(k: Knowledge, a: number, b: number, tie: Tie) {
  const row = k.ties.get(a) ?? new Map<number, Tie>();
  row.set(b, tie);
  k.ties.set(a, row);
}

/** Everything the player knows about how `id` gets on with others, both ways, newest first. */
export function tiesOf(k: Knowledge, id: number): { other: number; from: Tie | null; to: Tie | null }[] {
  const others = new Set<number>([...(k.ties.get(id)?.keys() ?? [])]);
  for (const [a, row] of k.ties) if (row.has(id)) others.add(a);
  others.delete(id);
  return [...others]
    .map((other) => ({ other, from: k.ties.get(id)?.get(other) ?? null, to: k.ties.get(other)?.get(id) ?? null }))
    .sort((x, y) => Math.max(y.from?.day ?? -1, y.to?.day ?? -1) - Math.max(x.from?.day ?? -1, x.to?.day ?? -1));
}

/** What a story the player heard says about who feels what for whom (true or not: it's what they were told). */
export function storyTies(s: Story): [number, number, number][] {
  if (s.target < 0) return [];
  switch (s.kind) {
    case 'couple':
      return [
        [s.actor, s.target, LEVEL.close],
        [s.target, s.actor, LEVEL.close],
      ];
    case 'putdown':
    case 'rumor':
      return [
        [s.actor, s.target, LEVEL.cool - 1],
        [s.target, s.actor, LEVEL.cool - 1],
      ];
    case 'leaveout':
    case 'turneddown':
      return [[s.actor, s.target, LEVEL.cool]];
    case 'breakup':
      return [
        [s.actor, s.target, LEVEL.cool],
        [s.target, s.actor, LEVEL.cool],
      ];
    default:
      return [];
  }
}

/** Note what the stories the player has heard say about who gets on with whom. */
export function hearStories(w: World, k: Knowledge, pid: number) {
  for (const sid of w.people[pid].stories) {
    const s = w.stories[sid];
    for (const [a, b, bond] of storyTies(s)) {
      if (a === pid || b === pid) continue;
      const known = k.ties.get(a)?.get(b);
      // Seeing it for yourself beats hearsay, and newer beats older.
      if (known && (known.how === 'saw' || known.day >= s.day)) continue;
      noteTie(k, a, b, { bond, day: s.day, how: 'heard' });
    }
  }
}

/**
 * Someone's personality in a word, from the traits that drive how they act. The strongest trait wins:
 * a bully (edgy and status-hungry), then mean, warm, shy, outgoing, curious, sensitive, laid-back.
 */
export function personalityWord(p: Person): string {
  const T = p.personality;
  if (T.A === -1 && T.statusDrive === 2) return 'bully';
  if (T.A === -1) return 'mean';
  if (T.A === 1) return 'warm';
  if (T.E === -1) return 'shy';
  if (T.E === 1) return 'outgoing';
  if (T.O === 1) return 'curious';
  if (T.N === 1) return 'sensitive';
  if (T.N === -1) return 'laid-back';
  return 'easygoing';
}

/** What each personality word means, for the player. */
export const PERSONALITY_MEANS: Record<string, string> = {
  bully: 'Edgy and hungry for status: likely to put down people below them.',
  mean: 'Edgy: teases, and can be cutting.',
  warm: 'Kind: compliments, listens, rarely mean.',
  shy: 'Quiet, especially in groups; a good listener.',
  outgoing: 'Talks to everyone, and to the whole table.',
  curious: 'Asks a lot of questions, and they land well.',
  sensitive: 'Feels things strongly; tuned in to other people.',
  'laid-back': 'Hard to rattle.',
  easygoing: 'Nothing stands out yet.',
};
