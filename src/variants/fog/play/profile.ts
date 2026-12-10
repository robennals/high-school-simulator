/**
 * The profile screen: you pick your starting cards. Each step offers a set of cards and you choose some
 * number of them. Skills, hobbies and opinions are action cards (things you can say); personality cards
 * are modifiers (they change how your other cards work). Everyone also has the everyday cards.
 */
import type { Coach } from '../../../game/tutorial';
import { fill, h, pick } from '../../../game/ui';
import { LOOK_WORDS, lookWord } from '../../../game/looks';
import { ABILITIES, HERITAGES, INTERESTS, LOOKS, OPINION_TOPICS, type Ability, type Interest, type Look } from '../../../sim/content';
import { SHIRT_PROMPTS } from '../cards/lines';
import { TRAIT_CARDS, type PlayerProfile, type StartingOpinion, type TraitCard } from '../cards/player';
import { cardTitle } from './cardText';

const SKILL_EXTRA: Record<Ability, string> = {
  athletics: '',
  academics: 'Modifier too: homework counts double.',
  humor: 'Modifier too: your jokes land, even with strangers.',
  arts: '',
  style: 'Modifier too: ♥+1 more when you meet someone.',
  tech: '',
};

/** What each personality card does: these are the rules' own effects (cards.ts, world.ts, day.ts). */
export const TRAIT_TEXT: Record<TraitCard, { title: string; does: string }> = {
  outgoing: { title: 'Outgoing', does: 'Cards to the whole group cost 1⚡ less.' },
  reserved: { title: 'Reserved', does: 'Respond gives ♥+2, not ♥+1: you’re a good listener. Cards to a group of 4 or more cost 1⚡ more.' },
  warm: { title: 'Warm', does: 'Compliments land more easily (+1), and never look like sucking up.' },
  edgy: { title: 'Edgy', does: 'Tease and Brag cost 1⚡ less. First impressions with less popular people are ♥1 worse.' },
  organized: { title: 'Organized', does: 'Homework counts double, and your grades start higher.' },
  spontaneous: { title: 'Spontaneous', does: 'When someone says yes to hanging out, you get 1⚡ back.' },
  sensitive: { title: 'Sensitive', does: 'Ask more is free: you’re tuned in to people. Put-downs drain you more (3⚡).' },
  thickSkinned: { title: 'Thick-skinned', does: 'Flopped jokes and awkward open-ups cost you no ⚡, and put-downs don’t drain you.' },
  curious: { title: 'Curious', does: 'Getting to know people lands more easily (+1).' },
  traditional: { title: 'Traditional', does: 'Close friendships never fade, even when you don’t talk deeply for a while.' },
};

/** How many of each you choose. */
export const PICKS = { best: 1, interests: 3, opinions: 2, traits: 2, shirt: 1 } as const;

const EVERYDAY = ['ask', 'compliment', 'respond', 'joke', 'openup', 'invite', 'tease', 'putdown', 'standup'];

/** The profile screen. Resolves with the profile, or null if the player backs out to the title screen. */
export function chooseProfile(root: HTMLElement, coach: Coach): Promise<PlayerProfile | null> {
  coach.tip('profile');
  return new Promise((resolve) => {
    const state = {
      gender: (Math.random() < 0.5 ? 'girl' : 'boy') as 'girl' | 'boy',
      first: '',
      last: '',
      best: new Set<Ability>(),
      interests: new Set<Interest>(),
      opinions: new Map<number, 1 | -1>(),
      traits: new Set<TraitCard>(),
      look: null as Look | null,
      prompt: false,
    };
    const first = h('input', { class: 'name', placeholder: 'First name', oninput: (e) => (state.first = (e.target as HTMLInputElement).value) });
    const last = h('input', { class: 'name', placeholder: 'Last name', oninput: (e) => (state.last = (e.target as HTMLInputElement).value) });
    const rollName = () => {
      const heritage = pick(HERITAGES);
      first.value = state.first = pick(state.gender === 'boy' ? heritage.boys : heritage.girls);
      last.value = state.last = pick(heritage.last);
    };
    const genders = (['girl', 'boy'] as const).map((g) => h('button', { class: 'chip', onclick: () => ((state.gender = g), rollName(), update()) }, g === 'girl' ? 'Girl' : 'Boy'));

    /** A card you can pick: toggles in `set`, up to `max` of them. */
    const choice = <T>(set: Set<T>, value: T, max: number, kind: 'action' | 'modifier', title: string, gives: string[], extra = '') => {
      const el = h('button', {
        class: `card pick ${kind}`,
        onclick: () => {
          if (set.has(value)) set.delete(value);
          else if (set.size < max) set.add(value);
          else if (max === 1) (set.clear(), set.add(value));
          update();
        },
      });
      fill(el, h('div', { class: 'card-kind' }, kind === 'action' ? 'Action' : 'Modifier'), h('div', { class: 'card-title' }, title), ...gives.map((g) => h('div', { class: 'card-gives' }, g)), extra ? h('div', { class: 'card-blurb' }, extra) : null);
      return { el, on: () => set.has(value) };
    };

    const skills = ABILITIES.map((a) => choice(state.best, a, PICKS.best, 'action', a[0].toUpperCase() + a.slice(1), [cardTitle(`brag:${a}`, null), cardTitle(`help:${a}`, null)], SKILL_EXTRA[a]));
    const hobbies = INTERESTS.map((i) => choice(state.interests, i, PICKS.interests, 'action', i[0].toUpperCase() + i.slice(1), [cardTitle(`talk:${i}`, null)]));
    const traits = (Object.keys(TRAIT_CARDS) as TraitCard[]).map((t) => {
      const c = choice(state.traits, t, PICKS.traits, 'modifier', TRAIT_TEXT[t].title, [], TRAIT_TEXT[t].does);
      // Two sides of one trait don't go together.
      const other = (Object.keys(TRAIT_CARDS) as TraitCard[]).find((o) => o !== t && TRAIT_CARDS[o].trait === TRAIT_CARDS[t].trait)!;
      return { ...c, blocked: () => state.traits.has(other) };
    });
    // An opinion card: pick the topic, and which way you feel about it.
    const opinions = OPINION_TOPICS.map((topic, i) => {
      const el = h('div', { class: 'card pick action' });
      el.setAttribute('role', 'button');
      const way = (stance: 1 | -1, label: string) =>
        h('button', {
          class: 'chip small',
          onclick: (e: Event) => {
            e.stopPropagation();
            if (state.opinions.has(i) || state.opinions.size < PICKS.opinions) state.opinions.set(i, stance);
            update();
          },
        }, label);
      const love = way(1, 'Love it');
      const hate = way(-1, 'Can’t stand it');
      el.onclick = () => (state.opinions.has(i) ? state.opinions.delete(i) : state.opinions.size < PICKS.opinions && state.opinions.set(i, 1), update());
      const gives = h('div', { class: 'card-gives' });
      fill(el, h('div', { class: 'card-kind' }, 'Action'), h('div', { class: 'card-title' }, topic), h('div', { class: 'row' }, love, hate), gives);
      return { el, i, love, hate, gives };
    });

    // A shirt card: its style, and plain or with that style's conversation prompt.
    const shirts = LOOKS.map((look) => {
      const el = h('div', { class: 'card pick modifier' });
      el.setAttribute('role', 'button');
      const way = (prompt: boolean, label: string) =>
        h('button', { class: 'chip small', onclick: (e: Event) => (e.stopPropagation(), (state.look = look), (state.prompt = prompt), update()) }, label);
      const plain = way(false, 'Plain');
      const withPrompt = way(true, SHIRT_PROMPTS[look].name.replace(/^an? /, ''));
      el.onclick = () => ((state.look = state.look === look ? null : look), (state.prompt = false), update());
      const does = h('div', { class: 'card-blurb' });
      fill(el, h('div', { class: 'card-kind' }, 'Modifier'), h('div', { class: 'card-title' }, lookWord(look, LOOK_WORDS[look][0].toUpperCase() + LOOK_WORDS[look].slice(1))), h('div', { class: 'row wrap' }, plain, withPrompt), does);
      return { el, look, plain, withPrompt, does };
    });

    const hand = h('div', { class: 'row wrap starting-hand' });
    const start = h('button', { class: 'big', onclick: () => resolve(profile()) });
    const profile = (): PlayerProfile => ({
      first: state.first.trim() || 'Sam',
      last: state.last.trim() || 'Lee',
      gender: state.gender,
      best: [...state.best][0],
      interests: [...state.interests],
      opinions: [...state.opinions].map(([topic, stance]): StartingOpinion => ({ topic, stance })),
      traits: [...state.traits],
      look: state.look ?? 'plain',
      prompt: state.prompt,
    });
    const counter = (n: number, max: number) => h('span', { class: n === max ? 'count done' : 'count' }, `${n} of ${max} chosen`);
    const heads = {
      best: h('span', null),
      interests: h('span', null),
      opinions: h('span', null),
      traits: h('span', null),
      shirt: h('span', null),
    };

    const update = () => {
      genders.forEach((b, i) => b.classList.toggle('on', state.gender === (i === 0 ? 'girl' : 'boy')));
      for (const c of [...skills, ...hobbies]) c.el.classList.toggle('on', c.on());
      for (const t of traits) {
        t.el.classList.toggle('on', t.on());
        (t.el as HTMLButtonElement).disabled = t.blocked();
      }
      for (const o of opinions) {
        const stance = state.opinions.get(o.i);
        o.el.classList.toggle('on', stance !== undefined);
        o.love.classList.toggle('on', stance === 1);
        o.hate.classList.toggle('on', stance === -1);
        o.gives.textContent = stance === undefined ? '' : `Say what you think: you ${stance > 0 ? 'love' : 'can’t stand'} it`;
      }
      fill(heads.best, counter(state.best.size, PICKS.best));
      fill(heads.interests, counter(state.interests.size, PICKS.interests));
      fill(heads.opinions, counter(state.opinions.size, PICKS.opinions));
      fill(heads.traits, counter(state.traits.size, PICKS.traits));
      fill(heads.shirt, counter(state.look ? 1 : 0, PICKS.shirt));
      for (const s of shirts) {
        const on = state.look === s.look;
        s.el.classList.toggle('on', on);
        s.plain.classList.toggle('on', on && !state.prompt);
        s.withPrompt.classList.toggle('on', on && state.prompt);
        s.does.textContent = !on ? '' : state.prompt ? 'Anyone can ask you about it for free, and people in the same style are drawn to sit with you. But teasing you costs 1⚡ less.' : 'Nothing to start a conversation with, or to pick on.';
      }
      const p = profile();
      const actions = [
        ...(p.best ? [cardTitle(`brag:${p.best}`, null), cardTitle(`help:${p.best}`, null)] : []),
        ...p.interests.map((i) => cardTitle(`talk:${i}`, null)),
        ...p.opinions.map((o) => `Say what you think: ${OPINION_TOPICS[o.topic]}`),
      ];
      fill(
        hand,
        ...actions.map((a) => h('span', { class: 'hand-card action' }, a)),
        ...p.traits.map((t) => h('span', { class: 'hand-card modifier' }, TRAIT_TEXT[t].title)),
        ...(state.look ? [h('span', { class: 'hand-card modifier' }, state.prompt ? SHIRT_PROMPTS[state.look].name : `A plain ${LOOK_WORDS[state.look]} shirt`)] : []),
        ...EVERYDAY.map((k) => h('span', { class: 'hand-card everyday' }, cardTitle(k, null))),
      );
      const chosen = { best: state.best.size, interests: state.interests.size, opinions: state.opinions.size, traits: state.traits.size, shirt: state.look ? 1 : 0 };
      const missing = (Object.keys(PICKS) as (keyof typeof PICKS)[]).filter((k) => chosen[k] !== PICKS[k]);
      start.disabled = missing.length > 0;
      start.textContent = missing.length ? 'Choose all your cards to start' : 'Start school with these cards';
    };

    const section = (title: string, count: HTMLElement, note: string, ...cards: HTMLElement[]) =>
      h('section', null, h('h2', null, title, ' ', count), h('p', { class: 'muted small' }, note), h('div', { class: 'hand pick-row' }, ...cards));
    rollName();
    fill(
      root,
      h(
        'div',
        { class: 'create fade-in' },
        h('div', { class: 'game-name' }, 'High School Simulator'),
        h('h1', null, 'Choose your starting cards'),
        h('p', { class: 'tagline' }, 'You’re starting freshman year at a big new school, and you know nobody. Who you are decides your cards: action cards are things you can say, and modifier cards change how your other cards work.'),
        h('section', null, h('h2', null, 'Who are you?'), h('div', { class: 'row name-row' }, ...genders), h('div', { class: 'row name-row' }, first, last, h('button', { class: 'chip dice', onclick: rollName }, '🎲 Random name'))),
        section('Your best skill', heads.best, 'Choose 1. You can brag about it, and help people who are weaker at it.', ...skills.map((c) => c.el)),
        section('What you’re into', heads.interests, 'Choose 3. Each is a card for talking about it: people who are into it too like you for it.', ...hobbies.map((c) => c.el)),
        section('What you think', heads.opinions, 'Choose 2, and whether you love it or can’t stand it. People who agree like you more; people who don’t, less.', ...opinions.map((o) => o.el)),
        section('Your personality', heads.traits, 'Choose 2 modifiers. Not both sides of the same thing.', ...traits.map((t) => t.el)),
        section('Your shirt', heads.shirt, 'Choose a style: people who dress the same warm to you more when you meet. Then plain, or with something on it to start a conversation.', ...shirts.map((s) => s.el)),
        h('section', null, h('h2', null, 'Your starting hand'), h('p', { class: 'muted small' }, 'Everyone also has the everyday cards (in grey).'), hand),
        h('div', { class: 'row create-actions' }, h('button', { class: 'menu-btn', onclick: () => resolve(null) }, 'Back'), start),
      ),
    );
    update();
  });
}
