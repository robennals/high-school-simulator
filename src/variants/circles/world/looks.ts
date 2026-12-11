/**
 * What people wear and carry: the clues you have before you've met anyone. Clothes usually match what
 * someone's good at, and about half wear or carry a conversation starter, which usually does too. A group
 * shapes what its members are good at, so a sporty kid is probably good at athletics, and likely in Soccer.
 */
import { ABILITIES, type Ability, type Look } from '../../../sim/content';
import type { Rng } from '../../../sim/rng';
import type { Person } from './types';

/** What the people in each group tend to be good at, by the group's name. */
export const GROUP_ABILITY: Record<string, Ability> = {
  Soccer: 'athletics',
  Drama: 'arts',
  Gamers: 'tech',
  Band: 'arts',
  'the Lunch Table': 'style',
  Robotics: 'tech',
  'Art Club': 'arts',
  Debate: 'academics',
  Track: 'athletics',
  Choir: 'arts',
};

const LOOK_FOR: Record<Ability, Look> = {
  athletics: 'sporty',
  academics: 'preppy',
  humor: 'plain',
  arts: 'artsy',
  style: 'preppy',
  tech: 'techy',
};

export const LOOK_LABEL: Record<Look, string> = {
  sporty: 'sporty clothes',
  preppy: 'stylish clothes',
  alt: 'alt clothes',
  artsy: 'artsy clothes',
  techy: 'nerdy clothes',
  plain: 'plain clothes',
};

const PROPS: Record<Ability, string[]> = {
  athletics: ['a soccer ball', 'a team jersey', 'running spikes'],
  academics: ['a thick library book', 'a mathletes T-shirt', 'a stack of flashcards'],
  humor: ['a T-shirt with a pun on it', 'a joke-a-day calendar', 'a meme T-shirt'],
  arts: ['a sketchbook', 'a band T-shirt', 'a guitar case'],
  style: ['a designer bag', 'a fashion magazine', 'brand-new sneakers'],
  tech: ['a handheld game console', 'a robotics club T-shirt', 'a laptop covered in stickers'],
};

/** How often the clues match what someone's really good at. */
const LOOK_MATCHES = 0.7;
const PROP_MATCHES = 0.75;
const HAS_PROP = 0.5;
/** How often a group member's strength is the group's own thing. */
const GROUP_SHAPES = 0.6;

/** Settle what someone's good at (shaped by their main group) and what they wear and carry. */
export function dress(rng: Rng, p: Person, groupName: string | null): void {
  const groupAbility = groupName ? GROUP_ABILITY[groupName] : undefined;
  if (groupAbility && rng.chance(GROUP_SHAPES)) p.traits.strength = groupAbility;
  const s = p.traits.strength;
  p.look = rng.chance(LOOK_MATCHES) ? LOOK_FOR[s] : rng.pick(['sporty', 'preppy', 'alt', 'artsy', 'techy', 'plain'] as const);
  p.prop = rng.chance(HAS_PROP) ? rng.pick(PROPS[rng.chance(PROP_MATCHES) ? s : rng.pick(ABILITIES)]) : null;
}
