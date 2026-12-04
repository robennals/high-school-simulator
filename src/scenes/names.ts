/** How students are named on screen. */
import type { World } from '../cards/types';

/** A name to show: the first name, plus as much of the last name as it takes to tell them apart. */
export function shortName(w: World, id: number): string {
  const [given, family] = w.people[id].name.split(' ');
  const others = w.people.filter((q) => q.id !== id).map((q) => q.name.split(' '));
  if (!others.some(([f]) => f === given)) return given;
  if (!others.some(([f, l]) => f === given && l[0] === family[0])) return `${given} ${family[0]}.`;
  return `${given} ${family}`;
}
