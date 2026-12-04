/**
 * The scene game in the browser (docs/design/scenes.md): a start screen, then the day as a story feed with
 * choices as cards (move, cost, odds and every reason), dice you can see, a status bar, and the School Map.
 * The game itself is the same code the terminal version and the tests play (src/scenes/game.ts); this file
 * only shows it.
 */
import { ABILITIES, INTERESTS, type Ability, type Interest } from '../sim/content';
import { friendsOf } from '../cards/world';
import { activityName, belongings, crowds, crowdsOf, everyoneIn, letsIn, placeInCrowd, strengthIn, teams } from '../scenes/crowds';
import { first, newGame, place, playDay, type Choice, type Game, type Player, type Profile, type SayKind } from '../scenes/game';
import { personInfo, type PersonInfo } from '../scenes/map';
import { MOVES } from '../scenes/types';
import type { Rolled } from '../scenes/roll';
import { placeText, type PersonLine } from '../scenes/talk';

const app = document.getElementById('app')!;

/** Make an element: el('div.card', {onclick}, child, 'text'). */
function el<K extends keyof HTMLElementTagNameMap>(spec: `${K}${string}`, attrs: Partial<Record<string, unknown>> = {}, ...kids: (Node | string | null | false)[]): HTMLElementTagNameMap[K] {
  const [tag, ...classes] = spec.split('.');
  const node = document.createElement(tag as K);
  if (classes.length) node.className = classes.join(' ');
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v as EventListener);
    else if (v !== undefined && v !== null && v !== false) node.setAttribute(k, String(v));
  }
  for (const kid of kids) if (kid !== null && kid !== false) node.append(kid);
  return node;
}

const ABILITY_NAMES: Record<Ability, string> = { athletics: 'Sports', academics: 'Schoolwork', humor: 'Being funny', arts: 'Art & music', style: 'Style', tech: 'Tech' };

// ---------------------------------------------------------------- the start screen

function startScreen(): Promise<Profile> {
  return new Promise((resolve) => {
    const strengths = new Set<Ability>();
    const interests = new Set<Interest>();
    let gender: 'boy' | 'girl' = 'girl';
    const name = document.createElement('input');
    Object.assign(name, { className: 'name-input', type: 'text', placeholder: 'Your name', maxLength: 24 });
    const start = el('button.big', { disabled: true }, 'Start your first day');
    const check = () => {
      const ok = name.value.trim().length > 0 && strengths.size === 2 && interests.size >= 1;
      start.toggleAttribute('disabled', !ok);
    };
    name.addEventListener('input', check);
    const pick = <T,>(set: Set<T>, max: number, value: T, btn: HTMLElement) => {
      if (set.has(value)) set.delete(value);
      else if (set.size < max) set.add(value);
      btn.classList.toggle('on', set.has(value));
      check();
    };
    const genderRow = el('div.pills');
    for (const g of ['girl', 'boy'] as const) {
      const b = el('button.pill', { onclick: () => { gender = g; for (const x of genderRow.children) x.classList.toggle('on', x === b); } }, g === 'girl' ? 'Girl' : 'Boy');
      if (g === gender) b.classList.add('on');
      genderRow.append(b);
    }
    const strengthRow = el('div.pills');
    for (const a of ABILITIES) {
      const b = el('button.pill', {}, ABILITY_NAMES[a]);
      b.addEventListener('click', () => pick(strengths, 2, a, b));
      strengthRow.append(b);
    }
    const interestRow = el('div.pills');
    for (const i of INTERESTS) {
      const b = el('button.pill', {}, i);
      b.addEventListener('click', () => pick(interests, 3, i, b));
      interestRow.append(b);
    }
    start.addEventListener('click', () => {
      resolve({ name: name.value.trim(), gender, strengths: [...strengths] as [Ability, Ability], interests: [...interests] });
    });
    app.replaceChildren(
      el(
        'div.start',
        {},
        el('h1', {}, 'High School Simulator'),
        el('p.lede', {}, 'Your first day at a big high school. You know almost nobody. Two hundred other freshmen are working out where they fit too.'),
        el('label', {}, 'What’s your name?'),
        name,
        el('label', {}, 'You are a'),
        genderRow,
        el('label', {}, 'Pick two things you’re good at'),
        strengthRow,
        el('label', {}, 'Pick up to three things you’re into'),
        interestRow,
        el('p.hint', {}, 'The people you’d get on with best share what you’re into. You won’t know who they are until you spend time with them.'),
        start,
      ),
    );
    name.focus();
  });
}

// ---------------------------------------------------------------- the game screen

let g: Game;
const feed = el('div.feed');
const choices = el('div.choices');
const status = el('div.status');
const drawer = el('aside.drawer');

function shell() {
  const mapBtn = el('button.tool', { onclick: () => toggleDrawer('map') }, '🗺 School map');
  const rulesBtn = el('button.tool', { onclick: () => toggleDrawer('rules') }, '? How it works');
  app.replaceChildren(el('header.top', {}, status, el('div.tools', {}, mapBtn, rulesBtn)), el('main.play', {}, feed, choices), drawer);
}

function renderStatus() {
  const w = g.w;
  const me = w.people[g.you];
  const groups = belongings(w, g.you).map((b) => {
    const name = b.kind === 'team' ? activityName(String(b.key)) : b.leader === g.you ? 'your own crowd' : `${first(g, b.leader)}’s crowd`;
    return `${name}${b.kind === 'crowd' && !b.main ? ' (some days)' : ''} · ${b.strength === 'edge' ? 'on the edge' : b.strength}`;
  });
  const inCrowd = placeInCrowd(w, crowds(w), g.you);
  const friends = friendsOf(w, g.you).map((id) => first(g, id));
  status.replaceChildren(
    el('div.stat.rank', {}, el('span.k', {}, 'Ladder'), `#${place(g)} of ${w.n}`, el('span.sub', {}, `outrank ${w.rank[g.you]}`)),
    el('div.stat', {}, el('span.k', {}, 'Energy'), `⚡ ${me.energy}`),
    el('div.stat', {}, el('span.k', {}, 'Grades'), `${me.grades}/10`),
    el('div.stat.wide', {}, el('span.k', {}, 'Groups'), groups.length ? groups.join(' + ') : 'none yet', inCrowd ? el('span.sub', {}, `outranking ${inCrowd.outrank} of ${inCrowd.of} in your crowd`) : null),
    el('div.stat.wide', {}, el('span.k', {}, 'Friends'), friends.length ? friends.join(', ') : 'none yet'),
  );
  if (drawer.classList.contains('open')) renderDrawer();
}

function scrollDown() {
  requestAnimationFrame(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }));
}

const FACES = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

function say(text: string, kind: SayKind = 'text', roll?: Rolled) {
  if (kind === 'day') feed.append(el('h2.day', {}, text));
  else if (kind === 'week') feed.append(el('h2.week', {}, text));
  else if (kind === 'title') feed.append(el('h3.scene', {}, `✦ ${text}`));
  else if (kind === 'place') feed.append(el('p.place', {}, text));
  else if (kind === 'learned') feed.append(el('p.learned', {}, text));
  else if (kind === 'note') feed.append(el('p.note', {}, text));
  else if (kind === 'news') feed.append(el('p.news', {}, `• ${text}`));
  else if (kind === 'ladder') feed.append(el('pre.ladder', {}, text));
  else if (kind === 'roll' && roll) {
    const total = roll.dice[0] + roll.dice[1] + roll.mod;
    const word = roll.result === 'hit' ? 'It works' : roll.result === 'mixed' ? 'It works, at a cost' : 'It fails';
    feed.append(
      el(
        'div.roll',
        { 'data-result': roll.result },
        el('span.dice', {}, `${FACES[roll.dice[0]]} ${FACES[roll.dice[1]]}`),
        el('span.sum', {}, `${roll.dice[0]} + ${roll.dice[1]}${roll.mod ? ` ${roll.mod > 0 ? '+' : '−'} ${Math.abs(roll.mod)}` : ''} = ${total}`),
        el('span.word', {}, word),
      ),
    );
  } else feed.append(el('p.text', {}, text));
  renderStatus();
  scrollDown();
}

const pct = (n36: number) => Math.round((100 * n36) / 36);

/** One person's line: name, place, manner, what they're into, how they feel about you, and your chemistry. */
function personRow(p: PersonLine): HTMLElement {
  return el(
    `div.person.${p.toYou.replace(/ /g, '-')}`,
    {},
    el('span.pname', {}, `${p.leads ? '★ ' : ''}${p.name}`),
    el('span.pplace', { title: 'Place on the ladder (— until they outrank anyone)' }, placeText(p)),
    el(`span.pmanner.${p.manner}`, { title: 'Their manner: warm people are easier to approach, sharp ones harder; loud ones love a joke' }, [p.manner, p.energy].filter(Boolean).join(', ')),
    el('span.pinto', { title: 'What they’re into' }, p.into.length ? p.into.join(', ') : '—'),
    el('span.ptoyou', { title: 'How they feel about you' }, p.toYou),
    el('span.pchem', { title: 'How well you get on (? until you’ve spent time together)' }, p.chemistry),
  );
}

/** A choice card: its move, label and cost; the people it puts you with; if it's rolled, an odds bar and every reason; and what each result does. */
function card(c: Choice, pick: () => void): HTMLElement {
  const b = el('button.choice', { onclick: pick });
  if (c.move) b.append(el('span.move', { title: Object.values(MOVES).find((m) => m.name === c.move)?.means ?? '' }, c.move));
  const single = c.people?.length === 1 && c.people[0].name === c.label;
  if (!single) b.append(el('span.label', {}, c.label));
  if (c.cost) b.append(el('span.cost', {}, `${c.cost}⚡`));
  if (c.people?.length)
    b.append(
      el(
        'div.people',
        {},
        el('div.person.head', {}, el('span', {}, 'name'), el('span', {}, 'ladder'), el('span', {}, 'manner'), el('span', {}, 'into'), el('span', {}, 'toward you'), el('span.pchem', {}, 'click')),
        ...c.people.map(personRow),
      ),
    );
  if (c.odds) {
    const o = c.odds;
    b.append(
      el(
        'div.odds',
        {},
        el('div.bar', {}, el('span.hit', { style: `width:${pct(o.hit)}%` }), el('span.mixed', { style: `width:${pct(o.mixed)}%` }), el('span.miss', { style: `width:${pct(o.miss)}%` })),
        el('div.nums', {}, `works ${pct(o.hit)}% · at a cost ${pct(o.mixed)}% · fails ${pct(o.miss)}%`),
        el('div.why', {}, o.mods.length ? o.mods.map((m) => `${m.d > 0 ? '+' : '−'}${Math.abs(m.d)} ${m.why}`).join(' · ') : 'nothing helping or hurting'),
        c.effects ? el('div.effects', {}, el('span.e-hit', {}, `✓ ${c.effects.hit}`), el('span.e-mixed', {}, `~ ${c.effects.mixed}`), el('span.e-miss', {}, `✗ ${c.effects.miss}`)) : null,
      ),
    );
  } else if (c.move) b.append(el('div.why', {}, `no roll: ${c.effects?.hit ?? 'this just happens'}`));
  return b;
}

function choose(prompt: string, options: Choice[]): Promise<number> {
  return new Promise((resolve) => {
    const cards = options.map((c, i) =>
      card(c, () => {
        choices.replaceChildren();
        feed.append(el('p.chosen', {}, `→ ${c.label}`));
        resolve(i);
      }),
    );
    choices.replaceChildren(el('p.prompt', {}, prompt), el('div.cards', {}, ...cards));
    renderStatus();
    scrollDown();
  });
}

// ---------------------------------------------------------------- the drawer: map and rules

let drawerView: 'map' | 'rules' = 'map';

function toggleDrawer(view: 'map' | 'rules') {
  const open = drawer.classList.contains('open') && drawerView === view;
  drawerView = view;
  drawer.classList.toggle('open', !open);
  if (!open) renderDrawer();
}

function chip(p: PersonInfo): HTMLElement {
  const cls = p.you ? 'chip you' : !p.known ? 'chip unknown' : p.toYou.includes('♥♥') ? 'chip friend' : p.toYou.includes('♥') ? 'chip friendly' : p.toYou.includes('✗') ? 'chip cool' : 'chip';
  const title = p.known && !p.you ? `#${p.place} · outranks ${p.outranks} · respected by ${p.respectedBy}${p.profile ? ` · ${p.profile}` : ''}` : p.you ? `#${p.place} · outranks ${p.outranks}` : 'You haven’t spent time with them yet';
  return el(
    `span.${cls.replace(/ /g, '.')}`,
    { title },
    p.leads ? el('span.star', {}, '★') : null,
    p.name,
    p.known && !p.you ? el('span.meta', {}, ` #${p.place}${p.toYou ? ` ${p.toYou}` : ''}${p.profile ? ` ${p.profile}` : ''}`) : !p.known ? el('span.meta', {}, ' ?') : null,
  );
}

function renderDrawer() {
  // The drawer sits under the status bar, so the bar's buttons stay usable.
  document.documentElement.style.setProperty('--top-h', `${document.querySelector('.top')?.getBoundingClientRect().height ?? 70}px`);
  const close = el('button.close', { onclick: () => drawer.classList.remove('open') }, '×');
  if (drawerView === 'rules') {
    drawer.replaceChildren(
      close,
      el('h2', {}, 'How it works'),
      el('p', {}, 'Each day: before school, a class, lunch, after school, and an evening. You choose where to be; things happen with the people there.'),
      el('h3', {}, 'Rolls'),
      el('p', {}, 'Risky choices roll two dice plus bonuses. 10 or more: it works. 7–9: it works, at a cost. 6 or less: it fails. With no bonuses that’s 17% / 42% / 42%. Bonuses (up to ±3) come from who likes you, who outranks you, who the room sides with, which friends are watching, what you’re good at, and whether you’re drained.'),
      el('h3', {}, 'Getting to know people'),
      el('p', {}, 'Everyone starts as a ?. Spend time with someone and you learn how well you get on (✦✦✦ really click … ⊘ don’t click) and what they’re good at. Ask friends for help with what they’re good at, and you get better at it too.'),
      el('h3', {}, 'Crowds'),
      el('p', {}, 'A crowd is who usually sits together at lunch. Its leader (★) decides who’s welcome. Sit with your crowd most days or its leader notices; build friendships elsewhere and you might start a crowd of your own.'),
      el('h3', {}, 'The moves'),
      el('ul', {}, ...Object.values(MOVES).map((m) => el('li', {}, el('b', {}, m.name), ` — ${m.means}`))),
    );
    return;
  }
  const w = g.w;
  const c = crowds(w);
  const list = [...c.members.entries()].sort(([, a], [, b]) => Math.min(...a.map((id) => place(g, id))) - Math.min(...b.map((id) => place(g, id))));
  const mine = crowdsOf(c, g.you);
  const crowdCards = list.map(([t, ids]) => {
    const lead = c.leader.get(t)!;
    const yours = mine.includes(t);
    const title = t === c.of[g.you] ? 'Your crowd' : yours ? `${first(g, lead)}’s crowd (some days)` : `${first(g, lead)}’s crowd`;
    const floaters = c.around.get(t) ?? [];
    return el(
      `div.crowd${yours ? '.mine' : ''}`,
      {},
      el('div.crowd-head', {}, el('b', {}, title), yours ? el('span.tag', {}, `you: ${strengthIn(w, g.you, everyoneIn(c, t))}`) : !letsIn(w, c, t, g.you) ? el('span.tag.shut', {}, 'no room for you') : null),
      el('div.chips', {}, ...[...ids].sort((a, b) => place(g, a) - place(g, b)).map((id) => chip(personInfo(g, id, lead)))),
      floaters.length ? el('div.floaters', {}, 'also some days: ', ...floaters.map((id) => chip(personInfo(g, id, -1)))) : null,
    );
  });
  const teamCards = [...teams(w).values()].map((team) =>
    el(
      `div.crowd${team.members.includes(g.you) ? '.mine' : ''}`,
      {},
      el('div.crowd-head', {}, el('b', {}, activityName(team.activity)), el('span.tag', {}, `${team.members.length}${team.members.includes(g.you) ? ` · you: ${strengthIn(w, g.you, team.members)}` : ''}`)),
      el('div.chips', {}, ...[...team.members].sort((a, b) => place(g, a) - place(g, b)).map((id) => chip(personInfo(g, id, team.leader)))),
    ),
  );
  drawer.replaceChildren(
    close,
    el('h2', {}, 'The School Map'),
    el('p.legend', {}, '★ leads · ♥ likes you · ♥♥ friend · ✗ dislikes you · ▲ outranks you · ▼ you outrank them · ✦✦✦ … ⊘ how well you get on · ? not met yet (a ? after something means it’s a guess)'),
    el('h3', {}, 'Lunch crowds'),
    ...crowdCards,
    el('h3', {}, 'Teams and clubs'),
    ...teamCards,
  );
}

// ---------------------------------------------------------------- go

const player: Player = { say, choose };

const profile = await startScreen();
g = newGame(Math.floor(Math.random() * 1e6), profile);
shell();
say(`You are ${profile.name}. It’s the first day of freshman year.`, 'note');
for (;;) await playDay(g, player);
