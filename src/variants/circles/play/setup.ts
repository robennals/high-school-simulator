/** Before a Circles game: your name, and what you're good at. */
import { ABILITIES, type Ability } from '../../../sim/content';
import { fill, h } from '../../../game/ui';
import type { You } from '../world/create';

export function chooseSetup(root: HTMLElement): Promise<You | null> {
  return new Promise((resolve) => {
    let strength: Ability = 'arts';
    const name = h('input', { type: 'text', value: 'Sam Rivera', placeholder: 'Your name' });
    const draw = () =>
      fill(
        root,
        h(
          'div',
          { class: 'c-screen c-setup fade-in' },
          h('h2', null, 'Circles'),
          h('p', null, 'A school of 40 people, a handful of groups, and you, knowing nobody. Find out who leads what, win people over, and rise: take over a group, or split off and start your own.'),
          h('label', null, 'Your name ', name),
          h('p', null, 'What are you good at? Helping with it, or pitching in with it, counts for more.'),
          h('div', { class: 'c-abilities' }, ...ABILITIES.map((a) => h('button', { class: a === strength ? 'known' : '', onclick: () => ((strength = a), draw()) }, a))),
          h(
            'div',
            { class: 'c-setup-go' },
            h('button', { onclick: () => resolve(null) }, 'Back'),
            h('button', { class: 'big', onclick: () => resolve({ name: name.value.trim() || 'Sam Rivera', strength }) }, 'Start the semester'),
          ),
        ),
      );
    draw();
  });
}
