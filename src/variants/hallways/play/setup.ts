/**
 * Before a Hallways game: your name (type one, or spin for a suggestion), whether you're a boy or a girl,
 * what you're good at, and how you dress. The screen is built once; picking an option only moves the
 * highlight, so nothing flashes.
 */
import { ABILITIES, type Ability, type Look } from '../../../sim/content';
import { fill, h } from '../../../game/ui';
import { suggestName, type You } from '../world/create';
import { LOOK_COLOR, LOOK_LABEL } from '../world/looks';

const LOOKS: Look[] = ['sporty', 'preppy', 'techy', 'artsy', 'alt', 'plain'];

const pickAny = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];

/**
 * A row of options, one highlighted. Clicking one highlights it in place and calls `set`, so the rest of
 * the screen isn't redrawn.
 */
function options<T>(items: readonly T[], current: T, label: (x: T) => string, set: (x: T) => void, swatch?: (x: T) => string): HTMLElement {
  const buttons = items.map((x) =>
    h(
      'button',
      {
        class: x === current ? 'on' : '',
        onclick: () => {
          buttons.forEach((b, i) => b.classList.toggle('on', items[i] === x));
          set(x);
        },
      },
      swatch ? h('span', { class: 'p-swatch', style: `background:${swatch(x)}` }) : null,
      label(x),
    ),
  );
  return h('div', { class: 'h-picks' }, ...buttons);
}

export function chooseSetup(root: HTMLElement): Promise<You | null> {
  return new Promise((resolve) => {
    let strength: Ability = 'arts';
    let gender: 'boy' | 'girl' = 'girl';
    let look: Look = 'artsy';
    const name = h('input', { type: 'text', value: suggestName(gender, pickAny), placeholder: 'Your name' });
    /** Whether the name is still one we suggested, so switching boy/girl can suggest a fitting one. */
    let suggested = true;
    name.addEventListener('input', () => (suggested = false));
    const spin = () => {
      name.value = suggestName(gender, pickAny);
      suggested = true;
    };
    fill(
      root,
      h(
        'div',
        { class: 'h-setup fade-in' },
        h('h2', null, 'Hallways'),
        h('p', null, 'Walk the halls of a school of 40, where nobody knows you yet. Walk up to a group and talk to them: they throw social moves at you, and you answer. Find out who leads what, win people over, then take over a group, or split off and start your own.'),
        h('label', { class: 'h-name' }, 'Your name ', name, h('button', { class: 'h-spin', title: 'Suggest another name', onclick: spin }, '🎲 Spin')),
        h('p', null, 'You are a'),
        options(['girl', 'boy'] as const, gender, (g) => g, (g) => {
          gender = g;
          if (suggested) spin();
        }),
        h('p', null, 'What are you good at? Helping or pitching in with it counts for more.'),
        options(ABILITIES, strength, (a) => a, (a) => (strength = a)),
        h('p', null, 'How do you dress? People warm a little faster to people who dress like them, and each group has its own look.'),
        options(LOOKS, look, (l) => LOOK_LABEL[l], (l) => (look = l), (l) => LOOK_COLOR[l]),
        h(
          'div',
          { class: 'h-setup-go' },
          h('button', { onclick: () => resolve(null) }, 'Back'),
          h('button', { class: 'big', onclick: () => resolve({ name: name.value.trim() || suggestName(gender, pickAny), gender, strength, look }) }, 'Start the semester'),
        ),
      ),
    );
  });
}
