/**
 * What people wear and carry: the clues you have before you've met anyone. People in a group tend to
 * dress alike (the Varsity Crew in sporty clothes, Pixel Pack in nerdy ones), and people tend to like
 * people who dress like them. A group also shapes what its members are good at, and about half the school
 * wears or carries a conversation starter, which usually matches what they're good at.
 */
import { ABILITIES, type Ability, type Look } from '../../../sim/content';
import type { Rng } from '../../../sim/rng';
import type { Group, Person } from './types';

/** The kinds of group a school starts with: a catchy name, what members tend to be good at, and how they dress. */
export const GROUP_KINDS: { name: string; ability: Ability; look: Look }[] = [
  { name: 'The Varsity Crew', ability: 'athletics', look: 'sporty' },
  { name: 'Spotlight', ability: 'arts', look: 'artsy' },
  { name: 'Pixel Pack', ability: 'tech', look: 'techy' },
  { name: 'The Trendsetters', ability: 'style', look: 'preppy' },
  { name: 'Brass & Sass', ability: 'arts', look: 'alt' },
  { name: 'Hot Takes', ability: 'academics', look: 'preppy' },
  { name: 'Punchline Club', ability: 'humor', look: 'plain' },
  { name: 'Bot Squad', ability: 'tech', look: 'techy' },
  { name: 'Track Stars', ability: 'athletics', look: 'sporty' },
  { name: 'Sketch Society', ability: 'arts', look: 'artsy' },
];

const LOOK_FOR: Record<Ability, Look> = {
  athletics: 'sporty',
  academics: 'preppy',
  humor: 'plain',
  arts: 'artsy',
  style: 'preppy',
  tech: 'techy',
};

export const LOOK_LABEL: Record<Look, string> = {
  sporty: 'sporty',
  preppy: 'stylish',
  alt: 'alt',
  artsy: 'artsy',
  techy: 'nerdy',
  plain: 'plain',
};

/** Shirt colours for each look, on the map and in conversations. */
export const LOOK_COLOR: Record<Look, string> = {
  sporty: '#e4572e',
  preppy: '#4c86c6',
  alt: '#3b3b48',
  artsy: '#9b59b6',
  techy: '#2bb3a3',
  plain: '#c9b79c',
};

const PROPS: Record<Ability, string[]> = {
  athletics: ['a soccer ball', 'a team jersey', 'running spikes'],
  academics: ['a thick library book', 'a mathletes T-shirt', 'a stack of flashcards'],
  humor: ['a T-shirt with a pun on it', 'a joke-a-day calendar', 'a meme T-shirt'],
  arts: ['a sketchbook', 'a band T-shirt', 'a guitar case'],
  style: ['a designer bag', 'a fashion magazine', 'brand-new sneakers'],
  tech: ['a handheld game console', 'a robotics club T-shirt', 'a laptop covered in stickers'],
};

/** What a prop hints its owner is good at (a hint only: some carry things that aren't their strength). */
export function propHint(prop: string): Ability | null {
  return ABILITIES.find((a) => PROPS[a].includes(prop)) ?? null;
}

/** How often a group member dresses the group's way. */
const DRESSES_LIKE_GROUP = 0.75;
/** For people in no group: how often clothes match what they're good at. */
const LOOK_MATCHES = 0.7;
const PROP_MATCHES = 0.75;
const HAS_PROP = 0.5;
/** How often a group member's strength is the group's own thing. */
const GROUP_SHAPES = 0.6;

/** Settle what someone's good at (shaped by their main group) and what they wear and carry. */
export function dress(rng: Rng, p: Person, group: Group | null): void {
  if (group && rng.chance(GROUP_SHAPES)) p.traits.strength = group.ability;
  const s = p.traits.strength;
  const any = rng.pick(['sporty', 'preppy', 'alt', 'artsy', 'techy', 'plain'] as const);
  if (group) p.look = rng.chance(DRESSES_LIKE_GROUP) ? group.look : any;
  else p.look = rng.chance(LOOK_MATCHES) ? LOOK_FOR[s] : any;
  p.prop = rng.chance(HAS_PROP) ? rng.pick(PROPS[rng.chance(PROP_MATCHES) ? s : rng.pick(ABILITIES)]) : null;
}

/**
 * A one-word read on someone's personality, from how nice they are and how much they care about rank.
 * Null until the player has found out how nice they are; without their drive, it's a softer guess.
 */
export function personality(p: Person, known: readonly string[]): string | null {
  if (!known.includes('niceness')) return null;
  const { niceness, drive } = p.traits;
  const ambitious = known.includes('drive') && drive === 2;
  if (niceness >= 1) return ambitious ? 'Natural leader' : 'Kind';
  if (niceness <= -1) return ambitious ? 'Power player' : 'Sharp-tongued';
  return ambitious ? 'Ambitious' : 'Easygoing';
}
