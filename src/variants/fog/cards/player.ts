/**
 * Putting a human player into the school: their profile becomes a student whose choices come from the
 * screen, not the policy (world.playerId).
 */
import { ABILITIES, OPINION_TOPICS, type Ability, type Interest, type Look } from '../../../sim/content';
import { recomputeStanding } from './school';
import type { Person, Side, World } from './types';

/** The personality cards: each is one side of a trait. */
export const TRAIT_CARDS = {
  outgoing: { trait: 'E', side: 1 },
  reserved: { trait: 'E', side: -1 },
  warm: { trait: 'A', side: 1 },
  edgy: { trait: 'A', side: -1 },
  organized: { trait: 'C', side: 1 },
  spontaneous: { trait: 'C', side: -1 },
  sensitive: { trait: 'N', side: 1 },
  thickSkinned: { trait: 'N', side: -1 },
  curious: { trait: 'O', side: 1 },
  traditional: { trait: 'O', side: -1 },
} as const satisfies Record<string, { trait: 'E' | 'A' | 'C' | 'N' | 'O'; side: Side }>;
export type TraitCard = keyof typeof TRAIT_CARDS;

/** An opinion the player starts with: love (1) or can't stand (−1) one of OPINION_TOPICS. */
export interface StartingOpinion {
  topic: number;
  stance: 1 | -1;
}

/**
 * What the profile screen decides: the player picks their starting cards. Their best skill (Brag and
 * Offer help), hobbies (Talk about…), opinions (Say what you think), personality cards, which change
 * how other cards work, and a shirt. Any trait without a card is in the middle.
 */
export interface PlayerProfile {
  first: string;
  last: string;
  gender: 'boy' | 'girl';
  best: Ability;
  interests: Interest[];
  opinions: StartingOpinion[];
  traits: TraitCard[];
  /** Your shirt: its style, and whether it has that style's conversation prompt. */
  look: Look;
  prompt: boolean;
}

/** A best skill is this strong (enough for Brag and Offer help cards); every other ability is average. */
export const BEST_SKILL = 4;
export const OTHER_SKILL = 2;

/** Make student 0 the player. They start knowing nobody, as a new kid would. */
export function addPlayer(w: World, profile: PlayerProfile): Person {
  const p = w.people[0];
  p.name = `${profile.first} ${profile.last}`.trim();
  p.gender = profile.gender;
  p.look = profile.look;
  p.shirt = { prompt: profile.prompt };
  p.abilities = Object.fromEntries(ABILITIES.map((a) => [a, a === profile.best ? BEST_SKILL : OTHER_SKILL])) as Record<Ability, number>;
  const side = (trait: 'E' | 'A' | 'C' | 'N' | 'O'): Side => profile.traits.map((t) => TRAIT_CARDS[t]).find((c) => c.trait === trait)?.side ?? 0;
  p.personality = { ...p.personality, E: side('E'), A: side('A'), C: side('C'), N: side('N'), O: side('O'), statusDrive: 1 };
  p.interests = new Map(profile.interests.map((i) => [i, 1 as const]));
  p.opinions = new Int8Array(OPINION_TOPICS.length);
  for (const o of profile.opinions) p.opinions[o.topic] = 2 * o.stance;
  // Grades start where anyone's would with these skills (world.ts), without the luck.
  p.grades = Math.min(10, 3 + p.abilities.academics + (p.personality.C === 1 ? 1 : 0));
  p.activity = null;
  for (let o = 0; o < w.n; o++) {
    if (o === p.id) continue;
    w.bond[p.id * w.n + o] = w.bond[o * w.n + p.id] = 0;
    w.met[p.id * w.n + o] = w.met[o * w.n + p.id] = 0;
    w.openedUp[p.id * w.n + o] = w.openedUp[o * w.n + p.id] = 0;
    w.knows[p.id * w.n + o] = w.knows[o * w.n + p.id] = 0;
    w.deepContact[p.id * w.n + o] = w.deepContact[o * w.n + p.id] = -1;
  }
  // ...and nobody has heard the player say what they think, nor the player them.
  const topics = OPINION_TOPICS.length;
  for (const key of [...w.claims.keys()]) {
    const pair = Math.floor(key / topics);
    if (Math.floor(pair / w.n) === p.id || pair % w.n === p.id) w.claims.delete(key);
  }
  w.playerId = p.id;
  // A new kid who knows nobody starts near the bottom, and says so from the first day.
  recomputeStanding(w);
  return p;
}
