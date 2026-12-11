/** Before a Hallways game: your name, whether you're a boy or a girl, what you're good at, and how you dress. */
import { ABILITIES, type Ability, type Look } from '../../../sim/content';
import { fill, h } from '../../../game/ui';
import type { You } from '../world/create';
import { LOOK_COLOR, LOOK_LABEL } from '../world/looks';

const LOOKS: Look[] = ['sporty', 'preppy', 'techy', 'artsy', 'alt', 'plain'];

export function chooseSetup(root: HTMLElement): Promise<You | null> {
  return new Promise((resolve) => {
    let strength: Ability = 'arts';
    let gender: 'boy' | 'girl' = 'girl';
    let look: Look = 'artsy';
    const name = h('input', { type: 'text', value: 'Sam Rivera', placeholder: 'Your name' });
    const pick = <T,>(items: readonly T[], current: T, label: (x: T) => string, set: (x: T) => void, swatch?: (x: T) => string) =>
      h('div', { class: 'h-picks' }, ...items.map((x) => h('button', { class: x === current ? 'on' : '', onclick: () => (set(x), draw()) }, swatch ? h('span', { class: 'p-swatch', style: `background:${swatch(x)}` }) : null, label(x))));
    const draw = () =>
      fill(
        root,
        h(
          'div',
          { class: 'h-setup fade-in' },
          h('h2', null, 'Hallways'),
          h('p', null, 'Walk the halls of a school of 40, where nobody knows you yet. Walk up to a group and talk to them: they throw social moves at you, and you answer. Find out who leads what, win people over, then take over a group, or split off and start your own.'),
          h('label', null, 'Your name ', name),
          h('p', null, 'You are a'),
          pick(['girl', 'boy'] as const, gender, (g) => g, (g) => (gender = g)),
          h('p', null, 'What are you good at? Helping or pitching in with it counts for more.'),
          pick(ABILITIES, strength, (a) => a, (a) => (strength = a)),
          h('p', null, 'How do you dress? People warm a little faster to people who dress like them, and each group has its own look.'),
          pick(LOOKS, look, (l) => LOOK_LABEL[l], (l) => (look = l), (l) => LOOK_COLOR[l]),
          h(
            'div',
            { class: 'h-setup-go' },
            h('button', { onclick: () => resolve(null) }, 'Back'),
            h('button', { class: 'big', onclick: () => resolve({ name: name.value.trim() || 'Sam Rivera', gender, strength, look }) }, 'Start the semester'),
          ),
        ),
      );
    draw();
  });
}
