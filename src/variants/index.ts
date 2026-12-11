/** Every variant of the game, in the order the title screen lists them; the first is the default. */
import type { VariantEntry } from './variant';

export const VARIANTS: readonly VariantEntry[] = [
  {
    id: 'fog',
    name: 'Fog',
    blurb: 'You find out what people are like by talking to them. No dice: whether a card lands depends on who they are.',
    load: () => import('./fog').then((m) => m.variant),
  },
  {
    id: 'dice',
    name: 'Dice',
    blurb: 'You can see what everyone is like from the start. Cards are settled by rolling two dice.',
    load: () => import('./dice').then((m) => m.variant),
  },
  {
    id: 'circles',
    name: 'Circles',
    blurb: 'Rise in groups by being liked: work out who leads what, win people over, then take over or split off.',
    load: () => import('./circles').then((m) => m.variant),
  },
  {
    id: 'hallways',
    name: 'Hallways',
    blurb: 'Circles as an RPG: walk your character up to groups, and talk to them in turn-based battles of social moves.',
    load: () => import('./hallways').then((m) => m.variant),
  },
];

/** The variant with this id, or the default. */
export function variantById(id: string | null): VariantEntry {
  return VARIANTS.find((v) => v.id === id) ?? VARIANTS[0];
}
