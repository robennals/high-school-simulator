/** The card-rules simulation's data: people, the world, stories and conversations. */
import type { Ability, Interest, Look } from '../../../sim/content';
import type { Spoken } from './lines';
import type { Rng } from '../../../sim/rng';
import type { Thread, ThreadMove, ThreadState } from './threads';

/** A personality trait: one side (+1), the other side (−1), or the middle (0). */
export type Side = -1 | 0 | 1;

/** What people value seeing in others (and so respect them for). */
export type Quality = 'funny' | 'athletic' | 'smart' | 'creative' | 'stylish' | 'techy';

export interface Personality {
  /** +1 outgoing, −1 reserved. */
  E: Side;
  /** +1 warm, −1 edgy. */
  A: Side;
  /** +1 organized, −1 spontaneous. */
  C: Side;
  /** +1 sensitive, −1 thick-skinned. */
  N: Side;
  /** +1 curious, −1 traditional. */
  O: Side;
  /** How much they care about standing: 0 low, 1 some, 2 a lot. Hidden, like the rest. */
  statusDrive: 0 | 1 | 2;
  /** The two qualities they most respect in others. */
  admires: [Quality, Quality];
}

/**
 * A shirt is in a style (the person's look) and either plain or with a conversation prompt on it (what
 * the prompt is depends on the style: a sports event, a band…). A prompt makes them easy to talk to, and
 * easy to pick on.
 */
export interface Shirt {
  prompt: boolean;
}

export interface Person {
  id: number;
  name: string;
  gender: 'boy' | 'girl';
  /** Which middle school they came from (prior friendships start here). */
  feeder: number;
  look: Look;
  shirt: Shirt;
  personality: Personality;
  /** 0–5 per ability, from a 12-point buy. */
  abilities: Record<Ability, number>;
  /** Hobbies they're into: 1 = into it, 2 = really into it. */
  interests: Map<Interest, 1 | 2>;
  /** −2 (can't stand it) … 2 (love it), per opinion topic. */
  opinions: Int8Array;
  energy: number;
  /** Energy they'll wake up with tomorrow (set by their evening). */
  nextWake: number;
  /** Grades, 0 (F) … 10 (A). */
  grades: number;
  /** Below this their parents ground them. */
  parentBar: number;
  activity: string | null;
  /** Who they're going out with, or −1. */
  partner: number;
  /** Ids of stories they hold. */
  stories: Set<number>;
  /** Stories they've told this week (too many and people stop believing them). */
  gossipThisWeek: number;
  /** How many times they've opened up this week (rule: OPEN_UPS_PER_WEEK). */
  openUpsThisWeek: number;
  /** Favors owed to them: debtor id → day it's forgotten. */
  favors: Map<number, number>;
  /** How many times each card has been played today (by card key): for the one-story-a-day rule. */
  used: Map<string, number>;
  /** Things to talk about this person chose to stop keeping up with (card keys), to make room. */
  dropped: Set<string>;
  practiceProgress: number;
  /** Last evening's day card (repeating one gives less). */
  lastEvening: string | null;
  phoneNights: number;
  /** The last day they made up a rumor (at most one a week). */
  lastRumor: number;
  /** Until this day, their mean cards cost 1 more (reported by a teacher). */
  meanCostUntil: number;
  /** How they look: indexes into the scene's skin and hair colors. */
  skin: number;
  hair: number;
  /** Whether they'd ever ask someone out. */
  romantic: boolean;
}

/**
 * A piece of gossip: who did what. True unless someone made it up (a rumor). `actor` is the person the
 * story is about — the one who looks bad if it's a story of something mean.
 */
export interface Story {
  id: number;
  kind: 'putdown' | 'leaveout' | 'couple' | 'breakup' | 'rumor' | 'lied' | 'turneddown';
  actor: number;
  target: number;
  day: number;
  true: boolean;
  /** Whether hearing it (and believing it) lowers Respect for the actor. */
  mean: boolean;
  /** Embarrassing for the person it's about (being turned down): believers respect them a little less. */
  embarrassing?: boolean;
  /** For a rumor: who made it up. */
  madeUpBy?: number;
  /** For a rumor: someone has found out it's a lie (the record gets set straight on Sunday). */
  foundOut?: boolean;
  /** For a rumor: the record has been set straight. */
  corrected?: boolean;
}

export interface World {
  rng: Rng;
  /** The human player's id, or −1 when the school runs on its own. The simulation never chooses for them. */
  playerId: number;
  n: number;
  people: Person[];
  day: number;
  /** Bond between a and b, stored at a*n+b and b*n+a (always equal). */
  bond: Int8Array;
  /** Respect from a to b at a*n+b. */
  respect: Int8Array;
  /** Whether a has had a first impression of b (a*n+b). */
  met: Uint8Array;
  /** Last day a and b played a card to each other (a*n+b, symmetric), −1 if never. */
  contact: Int16Array;
  /** Last day a and b shared a deep moment (a*n+b, symmetric), −1 if never. */
  deepContact: Int16Array;
  /** Standing 1–5 per person. */
  standing: Int8Array;
  stories: Story[];
  /** Per-week counters for the school rules. */
  week: WeekTrackers;
  /** Things that happened, counted, for the realism report. */
  tally: Map<string, number>;
  /** Put-downs, for the realism report: who, at what standing, and whether someone stepped in and stopped it. */
  putdowns: { day: number; bully: number; target: number; bullyStanding: number; intervened: boolean; stopped: boolean }[];
  /** Couples, for the realism report: who, when they got together, and when they broke up (−1 if still together). */
  romances: { a: number; b: number; start: number; end: number }[];
  /** Which class section each person is in, per period. */
  /** Who sits next to whom in each class period: decided the first day, then fixed. */
  classSeats?: number[][][];
  sections: Int16Array[];
  /** Friend pairs (Bond 8+) at the end of week 4, for measuring how many friendships last. */
  friendsWeek4?: Uint8Array;
  /** Weekly standing snapshots (for stability). */
  standingHistory: Int8Array[];
  /** Whether a knows something b loves (a*n+b): b talked about it, wore it, or told a. */
  knows: Uint8Array;
  /** The canned threads this school uses. */
  threads: readonly Thread[];
  /** Threads two people have had: owner, friend, thread id. */
  threadsHeard: Set<string>;
  /** openedUp[a * n + b]: a has opened up to b in an intimate moment (the both-ways rule needs it). */
  openedUp: Uint8Array;
  /** What each listener heard each speaker say about each topic: ((listener*n+speaker)*topics+topic) → stance. */
  claims: Map<number, number>;
  /** Invitations accepted today: pairs who'll hang out after school. */
  hangouts: [number, number][];
}

export interface WeekTrackers {
  /** Warm cards from a to b this week, at a*n+b. */
  warm: Uint8Array;
  /** Deep cards or hangouts between couples this week: person → count. */
  coupleTime: Map<number, number>;
}

/** One card played in a conversation. */
export interface Play {
  card: string;
  /** The whole card key, such as `talk:anime`: the repeat rule compares it. */
  key: string;
  actor: number;
  /** −1 for a card to the table. */
  target: number;
  /** For opinion cards: the topic and stance. */
  topic?: number;
  stance?: number;
  interest?: Interest;
  ability?: Ability;
  storyId?: number;
  /** Its place in a thread, if it's in one. */
  thread?: ThreadMove;
  /** For a response: the kind of card it answers. */
  answers?: string;
  /** For a response: it answers someone opening up, so they can answer back, deeply. */
  personal?: boolean;
  /** For jokes and other rolls: whether it worked. */
  success?: boolean;
  /** For a question: what it's about, if it's about their shirt's prompt or something they love. */
  about?: 'shirt' | 'love';
}

/**
 * What decides whether a card lands: the modifiers that apply here and now. No dice: it lands if they
 * add up to 0 or more. Each modifier says why, so the card can print it (Talking about something they love: +1).
 */
export interface Check {
  /** The modifiers that apply, each with why. It lands if they add up to 0 or more. */
  mods: { why: string; d: number }[];
  /**
   * Modifiers that depend on something the player may not know (someone's popularity, who their friends
   * are), whether they apply or not, so the screen can show a "?" without giving the answer away.
   */
  depends?: Depends[];
}

/** A modifier that depends on something about someone the player may not know. */
export interface Depends {
  /** Said with the answer, as in `mods`. */
  why: string;
  /** Their personality, their popularity, or who their friends are. */
  on: 'personality' | 'popularity' | 'friends';
  /** Whose. */
  of: number;
  /** Said without the answer: "if they're far more popular than you". */
  ifWhy: string;
  d: number;
  /** Whether it applies. */
  applies: boolean;
}

export interface Convo {
  members: number[];
  onlookers: number[];
  /** No one else can hear (a hangout, a call). Deep cards work best here. */
  private: boolean;
  /** A teacher is in the room: attacks cost 2 more. */
  teacher: boolean;
  plays: Play[];
  /** What each play said, in words, fixed when it was said (lines.ts). */
  said: Spoken[];
  /** The thread under way, if there is one. */
  thread?: ThreadState;
}
