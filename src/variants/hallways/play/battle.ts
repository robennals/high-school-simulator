/**
 * Talking to a group, as an RPG battle. You stand on the left, they stand on the right, each with a bar
 * over their head for how much they like you. Each round someone steps forward and uses a social move
 * (a put-down, a call for help, showing off); you answer with a move from the menu below (number keys
 * work too), your character steps forward to do it, and the bars move. Bigger moves cost more energy.
 * Click someone to aim your moves at them.
 */
import { h } from '../../../game/ui';
import { support } from '../world/rank';
import { PLAYER, type World } from '../world/types';
import { COST, complimentGrounds, costOf, moves, others, playMove, startVisit, type Answer, type Event, type Move, type MoveOption } from '../world/visit';
import { clothes, figure, groupChip, heartBar, knownGroups, nameTag, personalityChip, shownLike } from './people';

const ANSWER_LABEL: Record<Answer, string> = {
  backUp: 'Stand up for them',
  laughAlong: 'Laugh along',
  stayOut: 'Stay out of it',
  help: 'Help',
  pitchIn: 'Pitch in',
  goAlong: 'Go along with it',
  pushBack: 'Push back',
  admire: 'Say it was impressive',
  accept: 'Join them',
  decline: 'Maybe another time',
  shrugOff: 'Shrug it off',
  callOut: 'Call it out',
  laughOff: 'Laugh it off',
  hitBack: 'Hit back',
  ignore: 'Ignore it',
};

/** The burst over someone's head when they make a move, like a spell effect. */
const EVENT_ICON: Record<Event['kind'], string> = {
  attack: '💢',
  attackYou: '💢',
  help: '🙋',
  need: '📦',
  call: '📣',
  showoff: '✨',
  invite: '🤝',
  snub: '🙄',
  quiet: '',
};

const MOVE_ICON: Record<Answer | Exclude<Move['kind'], 'answer'>, string> = {
  chat: '💬',
  ask: '❓',
  compliment: '🌟',
  tease: '💢',
  bid: '👑',
  split: '🚩',
  leave: '👋',
  backUp: '🛡️',
  laughAlong: '😆',
  stayOut: '🤐',
  help: '🤝',
  pitchIn: '📦',
  goAlong: '👍',
  pushBack: '✋',
  admire: '👏',
  accept: '🙌',
  decline: '🙂',
  shrugOff: '🤷',
  callOut: '☝️',
  laughOff: '😄',
  hitBack: '💢',
  ignore: '😐',
};

const first = (w: World, p: number) => (p === PLAYER ? 'You' : w.people[p].name.split(' ')[0]);

/** The move each event is, in big letters, like an attack or a spell. */
function banner(w: World, e: Event): { who: string; move: string } | null {
  switch (e.kind) {
    case 'attack':
      return { who: first(w, e.actor), move: `PUT-DOWN on ${first(w, e.target)}` };
    case 'attackYou':
      return { who: first(w, e.actor), move: 'PUT-DOWN on you' };
    case 'help':
      return { who: first(w, e.asker), move: `ASKS FOR HELP (${e.area})` };
    case 'need':
      return { who: w.groups[e.group].name, move: `NEEDS A HAND (${e.area})` };
    case 'call':
      return { who: first(w, e.head), move: 'CALLS THE PLAN' };
    case 'showoff':
      return { who: first(w, e.actor), move: `SHOWS OFF (${e.area})` };
    case 'invite':
      return { who: first(w, e.actor), move: `INVITES YOU TO ${w.groups[e.group].name.toUpperCase()}` };
    case 'snub':
      return { who: first(w, e.actor), move: 'COLD SHOULDER' };
    case 'quiet':
      return null;
  }
}

/** Who steps forward for an event, and who it lands on. */
function eventCast(e: Event): { actor: number | null; target: number | null } {
  switch (e.kind) {
    case 'attack':
      return { actor: e.actor, target: e.target };
    case 'attackYou':
    case 'snub':
      return { actor: e.actor, target: PLAYER };
    case 'help':
      return { actor: e.asker, target: null };
    case 'call':
      return { actor: e.head, target: null };
    case 'showoff':
    case 'invite':
      return { actor: e.actor, target: null };
    case 'need':
    case 'quiet':
      return { actor: null, target: null };
  }
}

/** The log with runs of the same line merged, e.g. two chats in a row read "… (×2)". */
function collapse(log: string[]): string[] {
  const out: { line: string; times: number }[] = [];
  for (const line of log) {
    const last = out[out.length - 1];
    if (last?.line === line) last.times++;
    else out.push({ line, times: 1 });
  }
  return out.map((o) => (o.times > 1 ? `${o.line} (×${o.times})` : o.line));
}

/** How long your move plays before they make theirs. */
const YOUR_TURN_MS = 900;

/**
 * Each draw shows one beat of the fight: `you` is your character acting on someone, `them` is someone
 * in the group stepping forward with this round's event, `still` is a redraw with nothing new happening.
 */
type Beat = { kind: 'you'; move: Move } | { kind: 'them' } | { kind: 'still' };

export function battle(stage: HTMLElement, w: World, cluster: number[], onChange: () => void): Promise<void> {
  const v = startVisit(w, cluster, true);
  // Meeting them may have shown you groups, so what-you-know catches up straight away.
  onChange();
  let target: number | null = others(v)[0] ?? null;
  let complimenting = false;
  let recent: { person: number; delta: number; cause: string }[] = [];
  let busy = false;
  let timer = 0;
  /** The liking each bar showed last time, so bars slide from there. */
  const shown = new Map<number, number>();
  return new Promise((resolve) => {
    let keyed: (() => void)[] = [];
    const key = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (!busy && n >= 1 && n <= keyed.length) {
        e.preventDefault();
        keyed[n - 1]();
      } else if (v.over && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        done();
      }
    };
    const done = () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', key);
      resolve();
    };
    window.addEventListener('keydown', key);

    const act = (m: Move) => {
      if (busy) return;
      const mark = w.changes.length;
      playMove(w, v, m);
      recent = w.changes.slice(mark).filter((c) => c.seen && Math.round(c.delta) !== 0);
      complimenting = false;
      if (target !== null && !v.cluster.includes(target)) target = others(v)[0] ?? null;
      onChange();
      busy = true;
      draw({ kind: 'you', move: m });
      timer = window.setTimeout(() => {
        busy = false;
        draw(v.over ? { kind: 'still' } : { kind: 'them' });
      }, YOUR_TURN_MS);
    };

    const energyBar = () =>
      h(
        'div',
        { class: 'b-energy' },
        ...Array.from({ length: w.settings.energyPerDay }, (_, i) => h('span', { class: `b-cell${i < w.energy ? ' on' : ''}` })),
        h('span', { class: 'b-energy-num' }, `⚡ ${w.energy}/${w.settings.energyPerDay}`),
      );

    /** The figures and the move menu on screen, so aiming at someone or opening a submenu changes only those. */
    const fighterEls = new Map<number, HTMLElement>();
    let menuEl: HTMLElement | null = null;

    /** Aim at someone else, or open or close a submenu, without redrawing (and restarting) the arena. */
    const refreshMenu = () => {
      keyed = [];
      for (const [p, el] of fighterEls) el.classList.toggle('targeted', p === target);
      const next = menu();
      menuEl?.replaceWith(next);
      menuEl = next;
    };

    const draw = (beat: Beat) => {
      keyed = [];
      fighterEls.clear();
      const delta = new Map<number, number>();
      if (beat.kind === 'you') for (const c of recent) delta.set(c.person, (delta.get(c.person) ?? 0) + c.delta);
      const b = v.over ? null : banner(w, v.event);
      const cast = beat.kind === 'them' ? eventCast(v.event) : { actor: null, target: null };
      const yourTarget = beat.kind === 'you' && 'target' in beat.move ? beat.move.target : null;
      const yourIcon = beat.kind === 'you' ? MOVE_ICON[beat.move.kind === 'answer' ? beat.move.answer : beat.move.kind] : '';

      const fighter = (p: number, i: number) => {
        const me = p === PLAYER;
        const acting = me ? beat.kind === 'you' : cast.actor === p;
        const hit = (!me && yourTarget === p) || cast.target === p;
        const icon = acting ? (me ? yourIcon : EVENT_ICON[v.event.kind]) : !me && yourTarget === p ? yourIcon : '';
        const d = delta.get(p);
        const before = shown.get(p);
        const now = shownLike(w, p);
        if (now !== null) shown.set(p, now);
        const el = h(
          'div',
          {
            class: `b-fighter${me ? ' me' : ''}${acting ? ' acting' : ''}${hit ? ' hit' : ''}${p === target ? ' targeted' : ''}`,
            style: `--i:${i}`,
            onclick: me ? undefined : () => !busy && ((target = p), (complimenting = false), refreshMenu()),
          },
          h(
            'div',
            { class: 'b-plate' },
            h('div', null, nameTag(w, p), me ? null : personalityChip(w, p)),
            me ? energyBar() : h('div', null, ...knownGroups(w, p).map((g) => groupChip(w, g, p))),
            me ? null : clothes(w, p),
            me ? null : heartBar(w, p, true, before),
          ),
          h(
            'div',
            { class: 'b-body' },
            me ? null : h('div', { class: 'b-arrow' }, '▼'),
            icon ? h('div', { class: 'b-fx' }, icon) : null,
            d ? h('span', { class: `b-pop ${d > 0 ? 'pos' : 'neg'}` }, `${d > 0 ? '+' : ''}${Math.round(d)}`) : null,
            figure(w, p, me ? 3.6 : 3),
          ),
        );
        fighterEls.set(p, el);
        return el;
      };

      menuEl = v.over ? h('div', { class: 'b-menu' }, h('button', { class: 'big', onclick: done }, 'Back to the hallway (Space)')) : menu();

      stage.replaceChildren(
        h(
          'div',
          { class: `b-battle place-${w.period % 3}${busy ? ' busy' : ''}` },
          h(
            'div',
            { class: 'b-top' },
            h('div', { class: 'b-round' }, v.over ? 'The conversation’s over' : `Round ${v.round + 1} of ${w.settings.roundsPerVisit}`),
            b && beat.kind !== 'you' ? h('div', { class: `b-banner${beat.kind === 'them' ? ' fresh' : ''}` }, h('span', { class: 'b-who' }, b.who), ' used ', h('span', { class: 'b-move' }, `${b.move}!`)) : !v.over && beat.kind !== 'you' ? h('div', { class: 'b-banner quiet' }, 'Your move.') : null,
          ),
          h('div', { class: 'b-arena' }, h('div', { class: 'b-us' }, fighter(PLAYER, 0)), h('div', { class: 'b-them' }, ...others(v).map((p, i) => fighter(p, i)))),
          h(
            'div',
            { class: 'b-panel' },
            h(
              'div',
              { class: 'b-log' },
              ...collapse(v.log)
                .slice(-3)
                .map((l, i, all) => h('div', { class: i === all.length - 1 ? 'latest' : '' }, l)),
              recent.length
                ? h('div', { class: 'b-changes' }, ...recent.slice(0, 5).map((c) => h('div', { class: c.delta > 0 ? 'pos' : 'neg' }, `${first(w, c.person)} ♥ ${c.delta > 0 ? '+' : ''}${Math.round(c.delta)} (${c.cause})`)))
                : null,
            ),
            menuEl,
          ),
        ),
      );
    };

    /** A move card: its number key, an icon, what it is, and what it costs. */
    const card = (icon: string, text: string, cost: number, enabled: boolean, go: () => void, cls = '') => {
      if (enabled) keyed.push(go);
      return h(
        'button',
        { class: `b-act ${cls}`, disabled: !enabled, onclick: go },
        enabled ? h('span', { class: 'b-key' }, String(keyed.length)) : null,
        h('span', { class: 'b-icon' }, icon),
        h('span', { class: 'b-label' }, text),
        h('span', { class: `b-cost${cost ? '' : ' free'}` }, cost ? '⚡'.repeat(cost) : 'free'),
      );
    };

    /** The move menu. Each enabled move gets a number key, in order. */
    const menu = (): HTMLElement => {
      const opts = moves(w, v);
      const iconOf = (m: Move) => MOVE_ICON[m.kind === 'answer' ? m.answer : m.kind];
      const btn = (o: MoveOption | undefined, text: string, cls = '') => (o ? card(iconOf(o.move), text, o.cost, o.enabled, () => act(o.move), cls) : null);
      const answers = opts.flatMap((o) => (o.move.kind === 'answer' ? [{ option: o, answer: o.move.answer }] : []));
      const forTarget = (kind: Move['kind']) => opts.find((o) => o.move.kind === kind && 'target' in o.move && o.move.target === target);
      const prop = target !== null ? w.people[target].prop : null;
      const grounds = target !== null ? complimentGrounds(w, target) : [];
      const section = (title: string, ...items: (HTMLElement | null)[]) => h('div', { class: 'b-section' }, h('div', { class: 'b-section-title' }, title), h('div', { class: 'b-row' }, ...items));
      const plays = opts.flatMap((o) => {
        const m = o.move;
        if (m.kind === 'bid') {
          const g = w.groups[m.group];
          return [card(MOVE_ICON.bid, `Bid for head of ${g.name} (you ${Math.round(support(w, g, PLAYER))}, them ${Math.round(support(w, g, g.members[0]))})`, costOf(m), o.enabled, () => act(m), 'power')];
        }
        if (m.kind === 'split') {
          const go = () => {
            const name = (window.prompt('Name your new group', m.name) ?? '').trim();
            if (name) act({ ...m, name });
          };
          return [card(MOVE_ICON.split, `Start your own group from ${w.groups[m.group].name}`, costOf(m), o.enabled, go, 'power')];
        }
        return [];
      });
      return h(
        'div',
        { class: 'b-menu' },
        answers.length ? section('Answer', ...answers.map((a) => btn(a.option, ANSWER_LABEL[a.answer], 'answer'))) : null,
        target !== null
          ? section(
              `To ${first(w, target)}`,
              btn(forTarget('chat'), prop ? `Chat about ${prop.replace(/^an? /, 'their ')}` : 'Chat'),
              btn(forTarget('ask'), 'Ask about them'),
              grounds.length
                ? card(MOVE_ICON.compliment, 'Compliment…', COST.compliment, w.energy >= COST.compliment, () => ((complimenting = !complimenting), refreshMenu()))
                : card(MOVE_ICON.compliment, 'Compliment (nothing to go on yet)', COST.compliment, false, () => {}),
              btn(forTarget('tease'), 'Put them down', 'mean'),
            )
          : null,
        complimenting && target !== null
          ? section(
              'Compliment their… (★ = you know it, not just a guess)',
              ...grounds.map((g) => card(MOVE_ICON.compliment, `${g.ability}${g.sure ? ' ★' : ''} — ${g.why}`, COST.compliment, true, () => act({ kind: 'compliment', target: target!, ability: g.ability }), g.sure ? 'known' : '')),
            )
          : null,
        plays.length ? section('Make your play', ...plays) : null,
        h('div', { class: 'b-row b-leave' }, btn(opts.find((o) => o.move.kind === 'leave'), 'Leave')),
      );
    };
    draw({ kind: 'them' });
  });
}
