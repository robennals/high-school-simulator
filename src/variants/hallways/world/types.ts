/**
 * Hallways: the world's data. Everything here is plain arrays and objects (no Maps or Sets), so a world
 * saves as JSON. See docs/design/hallways-variant.md.
 */
import type { Ability, Look } from '../../../sim/content';
import type { Rng } from '../../../sim/rng';

/** How big the school is and how long a semester runs. Larger schools are expected later, so nothing assumes these. */
export interface Settings {
  people: number;
  groups: number;
  weeks: number;
  daysPerWeek: number;
  periodsPerDay: number;
  energyPerDay: number;
  /** No new group can be split off once there are this many. */
  maxGroups: number;
  /** A group with fewer members than this dissolves. */
  minGroupSize: number;
  /** How many members must like you more than their head before you can split off. */
  splitMin: number;
  roundsPerVisit: number;
  /** How many clusters the player is offered each period. */
  shownClusters: number;
}

export const DEFAULT_SETTINGS: Settings = {
  people: 40,
  groups: 5,
  weeks: 4,
  daysPerWeek: 5,
  periodsPerDay: 3,
  energyPerDay: 10,
  maxGroups: 7,
  minGroupSize: 3,
  splitMin: 3,
  roundsPerVisit: 5,
  shownClusters: 8,
};

/** Every number the rules use, in one place so the bots can tune them. */
export const TUNING = {
  /** The witness rule: a witness's liking of you moves by k × (their liking of the target) / 100. */
  witnessK: 4,
  /** Extra liking a witness with niceness above 0 loses when they see an attack. */
  niceWitnessCost: 2,
  chatBase: 3,
  ask: 2,
  complimentHit: 8,
  complimentMiss: -4,
  help: 12,
  helpStrength: 18,
  admire: 4,
  /**
   * Standing up for someone is the biggest single bond, and onlookers respect it: defenders are liked
   * and respected by their peers (Sainio et al., 2011). The attacker resents it, but less than the
   * person defended appreciates it.
   */
  backUp: 35,
  backUpAttacker: -8,
  /** What each onlooker who likes the target at least as much as the attacker thinks more of the defender. */
  backUpOnlookers: 4,
  laughTarget: -10,
  goAlong: 5,
  pushBackHead: -8,
  pushBackOthers: 3,
  tease: -15,
  pitchPresent: 6,
  pitchAbsent: 4,
  pitchStrength: 1.5,
  laughOffWitness: 2,
  ignoreWitness: -1,
  callOutSnubber: -4,
  callOutWitness: 2,
  /** Friendly moves (other than chat, which has its own formula) are scaled by 0.7 + 0.2 × common ground. */
  commonBase: 0.7,
  commonStep: 0.2,
  /** Each night, liking drifts this fraction of the way toward what the people ranked above think. */
  drift: 0.1,
  /** Each night, someone who knows of X's attacks and is nice loses this × X's meanness (up to meanCap) in liking for X. */
  meanCost: 2,
  meanCap: 3,
  /** How often the people in the game start attacks (scaled by low niceness and high drive). */
  attackRate: 0.015,
  /** When someone hears of an attack on a friend (liking > friendLine), they lose this for the attacker. */
  friendHears: -10,
  friendLine: 40,
  /** The chance someone in a cluster hears of an attack a knower there knows about. */
  hearChance: 0.5,
  /** A group invites you once its weighted average liking for you reaches this. */
  joinAt: 18,
  failedBid: -15,
  failedBidHead: 10,
  oldHead: -30,
  splitOldHead: -40,
  splitStayers: -10,
  /** A chat about the conversation starter someone wears or carries lands this much better. */
  propChat: 1.5,
  /** Kindness lands this much better between people who dress alike. */
  sameLook: 1.2,
  /** How much more people start out liking people who dress like them. */
  sameLookStart: 8,
  /** Chance a chat reveals a trait. */
  chatReveal: 0.4,
};

export type TraitKey = 'niceness' | 'strength' | 'common' | 'drive';
export const TRAIT_KEYS: TraitKey[] = ['niceness', 'strength', 'common', 'drive'];

export interface Traits {
  /** −2…2: how likely to attack (low) or help (high), and how much they hold attacks against the attacker. */
  niceness: number;
  /** Their best ability: a compliment on it lands, and help in it counts more. */
  strength: Ability;
  /** 0…3: how much they have in common with you. */
  common: number;
  /** 0…2: how much they care about rank. */
  drive: number;
}

export interface Person {
  id: number;
  name: string;
  gender: 'boy' | 'girl';
  skin: number;
  hair: number;
  /** What they wear: a clue to what they're good at, visible before you've met them. */
  look: Look;
  /** A conversation starter they wear or carry ("a soccer ball"), or null. Also a clue, and easy to chat about. */
  prop: string | null;
  traits: Traits;
  /** Attacks they've made, decaying by 1 a week. Hidden. */
  meanness: number;
  /** Witnesses to their put-downs: attention that counts for nothing. Shown. */
  noticed: number;
}

export interface Group {
  id: number;
  name: string;
  /** Index into the palette. */
  color: number;
  /** What members tend to be good at, and how they tend to dress (a split-off group keeps its parent's). */
  ability: Ability;
  look: Look;
  /** In rank order: members[0] is the head. */
  members: number[];
  alive: boolean;
  /** The day the current head took over (or the group started). The people in the game don't bid within a week of it. */
  since: number;
}

/** An attack someone made, and who knows about it. */
export interface Attack {
  actor: number;
  target: number;
  day: number;
  knowers: number[];
}

/** A change in how much someone likes the player, with its cause, for the screens. */
export interface Change {
  day: number;
  person: number;
  delta: number;
  cause: string;
  /** False for things that happened out of the player's sight (shown as arrows, explained in the summary). */
  seen: boolean;
}

/** Takeovers and splits anywhere in the school, for the week summary. */
export interface News {
  day: number;
  text: string;
}

/** What the player knows. */
export interface Knowledge {
  /** 1 once the player has seen this person (on the Now view or in a visit). */
  seen: number[];
  /** 1 once the player has been in a cluster with them (♥ shows as a number from then on). */
  met: number[];
  /**
   * "person:group" keys for group memberships the player knows of. You learn them by being with two or
   * more members of a group at once (or by being invited, or by joining).
   */
  groups: Record<string, true>;
  /** "group:a:b" keys (a < b) for pairs in a group the player has seen together, so knows which ranks higher. */
  order: Record<string, true>;
  /** "person:group" keys for heads the player has seen lead (calling the group's plan, or from inside it). */
  heads: Record<string, true>;
  /** "person:ability" keys for what the player has seen someone show off at (always their real strength). */
  showedOff: Record<string, true>;
  /** Traits revealed so far, per person. */
  traits: TraitKey[][];
  /** Friendliness the player has seen between pairs, keyed "a:b" with a < b. */
  ties: Record<string, number>;
}

export interface World {
  rng: Rng;
  settings: Settings;
  n: number;
  people: Person[];
  /** L[a * n + b]: how much a likes b, −100…100. */
  L: number[];
  groups: Group[];
  /** 0-based day of the semester. */
  day: number;
  period: number;
  /** The player's energy left today. */
  energy: number;
  attacks: Attack[];
  know: Knowledge;
  /** Changes in liking for the player, this week. */
  changes: Change[];
  news: News[];
  /** Lessons (1–7) the player has unlocked, in order. */
  lessons: number[];
  /** Lessons triggered this week but not yet shown. */
  pendingLessons: number[];
  /** How many times the player has asked about each person (for the "explore first" lesson). */
  asked: number[];
}

export const PLAYER = 0;
