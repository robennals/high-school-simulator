/**
 * Scenes (docs/design/scenes.md): short, written situations that happen to the player, cast with real
 * students from the school and resolved by a printed roll. Like a dungeon master's storylines: each has a
 * setup, a few things you could do, and outcomes that branch on the dice.
 */
import type { Ability } from '../sim/content';
import type { World } from '../cards/types';

/** Where the player is when a scene happens. */
export type Place = 'hallway' | 'class' | 'lunch' | 'practice' | 'evening';

/** A part in a scene: who plays it is decided by the scene's `cast`. `you` is always the player. */
export type Role = string;

/** What the scene knows when it's being cast and played. */
export interface SceneCtx {
  w: World;
  /** The player's id. */
  you: number;
  place: Place;
  /** Everyone else here: the table, the class row, the team. */
  present: number[];
  /** Who plays each part (`you` included once cast). */
  cast: Record<Role, number>;
}

/** One reason a roll is easier or harder, printed next to the odds ("+1 Maya likes you"). */
export interface Mod {
  d: number;
  why: string;
}

/** A modifier rule: looks at the scene and gives zero or more printed reasons. */
export type ModRule = (ctx: SceneCtx) => Mod[];

/** Something an outcome does to the world. Roles name people; `watchers` is everyone here but the two named. */
export type Effect =
  | { kind: 'bond'; a: Role; b: Role; d: number }
  /** Everyone present except `except` changes Bond with `b`. */
  | { kind: 'bondWatchers'; b: Role; d: number; except?: Role[] }
  /** A status contest: the winner moves up a step and the loser down, for each other and everyone watching. */
  | { kind: 'win'; winner: Role; loser: Role }
  | { kind: 'respect'; from: Role | 'watchers'; to: Role; d: number }
  | { kind: 'energy'; d: number }
  | { kind: 'grades'; d: number }
  /** A true story about it that everyone present now holds. */
  | { kind: 'story'; story: 'putdown' | 'leaveout' | 'turneddown' | 'lied'; actor: Role; target: Role }
  /** `debtor` owes you a favor. */
  | { kind: 'favor'; debtor: Role }
  /** You and `with` will hang out after school. */
  | { kind: 'hangout'; with: Role };

export interface Outcome {
  /** What happens, in second person. Placeholders: {role} for a first name, {role.he}/{role.him}/{role.his}. */
  text: string;
  fx: Effect[];
  /** The next beat, if the scene goes on. */
  next?: string;
}

/** One thing you could do. Without a roll it simply happens (`hit`). */
export interface Option {
  /** The move it is, from the list of moves (docs/design/scenes.md). */
  move: Move;
  /** What you do, as a button: "Tell Tyler to knock it off". */
  label: string;
  /** ⚡ it costs. */
  cost?: number;
  /** Whether you can choose it right now. */
  when?: (ctx: SceneCtx) => boolean;
  /** 2d6 + modifiers: 10+ hit, 7–9 mixed, 6 or less miss. */
  roll?: ModRule[];
  hit: Outcome;
  mixed?: Outcome;
  miss?: Outcome;
}

export interface Beat {
  /** What's happening, in second person. */
  text: string;
  options: Option[];
}

export interface SceneTemplate {
  id: string;
  title: string;
  /** The social principle this scene shows: one sentence, for the debrief. */
  teaches: string;
  places: Place[];
  /** Pick who plays each part from the people here, or null if this scene can't happen right now. */
  cast(ctx: Omit<SceneCtx, 'cast'>): Record<Role, number> | null;
  /** The first beat. */
  start: string;
  beats: Record<string, Beat>;
}

/**
 * The moves: the things a student can do at school. Every option is one of them, so scenes stay
 * comparable and the player learns a fixed vocabulary.
 */
export type Move =
  | 'approach' // join a group, sit down, walk up
  | 'help' // offer help
  | 'ask' // ask for help or a favor
  | 'assert' // tease, one-up, disagree, take charge
  | 'standup' // stick up for someone else
  | 'include' // bring someone in
  | 'exclude' // leave someone out
  | 'openup' // share something real
  | 'listen' // follow what someone's telling you
  | 'invite' // ask someone to do something
  | 'gossip' // pass on a story
  | 'laughoff' // take a jab lightly
  | 'goalong' // agree, laugh along, keep the peace
  | 'withdraw'; // say nothing, leave, let it go

/** Abilities rolls can use, re-exported for scene files. */
export type { Ability };
