/**
 * A variant: one version of the game's rules, to play and compare with the others. The shared parts
 * (the 3D school, the people, the title screen, the coach) are in src/game and src/sim; each variant
 * keeps everything else in its own folder: its card rules, its screens, its bots and its tests.
 */
import type { SchoolScene } from '../game/scene';

/** How the player chose to start from the title screen. */
export type Start = 'continue' | 'new' | 'tutorial';

/** What a variant gives the shared title screen. */
export interface Variant {
  /** The saved game's label for the title screen (whose game, and how far in), or null if there isn't one this variant can load. */
  saved(): Promise<string | null>;
  /** Play a game. 'back' if the player backed out before it began, so the title screen shows again. */
  play(ui: HTMLElement, scene: SchoolScene, start: Start): Promise<'back' | 'played'>;
}

/** A variant as the title screen lists it. Its code loads only once it's picked, so variants' styles can't clash. */
export interface VariantEntry {
  id: string;
  name: string;
  /** What's different about it, in a line. */
  blurb: string;
  load(): Promise<Variant>;
}
