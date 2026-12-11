/**
 * Talking to a group, as an RPG battle: the group lines up across the top, each with a bar for how much
 * they like you; you're at the bottom with your energy. Each round someone throws out a social move (a
 * put-down, a call for help, showing off), you pick a move back from the menu (number keys work too), and
 * the bars move. Click someone to aim your moves at them.
 */
import { ABILITIES } from '../../../sim/content';
import { h } from '../../../game/ui';
import { support } from '../world/rank';
import { PLAYER, type World } from '../world/types';
import { COST, moves, others, playMove, startVisit, type Answer, type Event, type Move, type MoveOption } from '../world/visit';
import { groupChip, heartBar, knownGroups, nameTag, personalityChip, portrait } from './people';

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

/** The move each event is, in big letters, like an attack or a spell. */
function banner(w: World, e: Event): { who: string; move: string } | null {
  const first = (p: number) => (p === PLAYER ? 'You' : w.people[p].name.split(' ')[0]);
  switch (e.kind) {
    case 'attack':
      return { who: first(e.actor), move: `PUT-DOWN on ${first(e.target)}` };
    case 'attackYou':
      return { who: first(e.actor), move: 'PUT-DOWN on you' };
    case 'help':
      return { who: first(e.asker), move: `ASKS FOR HELP (${e.area})` };
    case 'need':
      return { who: w.groups[e.group].name, move: `NEEDS A HAND (${e.area})` };
    case 'call':
      return { who: first(e.head), move: 'CALLS THE PLAN' };
    case 'showoff':
      return { who: first(e.actor), move: `SHOWS OFF (${e.area})` };
    case 'invite':
      return { who: first(e.actor), move: `INVITES YOU TO ${w.groups[e.group].name.toUpperCase()}` };
    case 'snub':
      return { who: first(e.actor), move: 'COLD SHOULDER' };
    case 'quiet':
      return null;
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

export function battle(stage: HTMLElement, w: World, cluster: number[], onChange: () => void): Promise<void> {
  const v = startVisit(w, cluster, true);
  let target: number | null = others(v)[0] ?? null;
  let complimenting = false;
  let recent: { person: number; delta: number; cause: string }[] = [];
  return new Promise((resolve) => {
    let keyed: (() => void)[] = [];
    const key = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= keyed.length) {
        e.preventDefault();
        keyed[n - 1]();
      } else if (v.over && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        done();
      }
    };
    const done = () => {
      window.removeEventListener('keydown', key);
      resolve();
    };
    window.addEventListener('keydown', key);

    const act = (m: Move) => {
      const mark = w.changes.length;
      playMove(w, v, m);
      recent = w.changes.slice(mark).filter((c) => c.seen);
      complimenting = false;
      if (target !== null && !v.cluster.includes(target)) target = others(v)[0] ?? null;
      draw();
      onChange();
    };

    const draw = () => {
      keyed = [];
      const delta = new Map<number, number>();
      for (const c of recent) delta.set(c.person, (delta.get(c.person) ?? 0) + c.delta);
      const b = v.over ? null : banner(w, v.event);
      stage.replaceChildren(
        h(
          'div',
          { class: 'b-battle' },
          h('div', { class: 'b-round' }, v.over ? 'The conversation’s over' : `Round ${v.round + 1} of ${w.settings.roundsPerVisit}`),
          h(
            'div',
            { class: 'b-foes' },
            ...others(v).map((p) => {
              const d = delta.get(p);
              return h(
                'div',
                { class: `b-foe${p === target ? ' targeted' : ''}`, onclick: () => ((target = p), (complimenting = false), draw()) },
                portrait(w, p),
                h(
                  'div',
                  { class: 'b-foe-info' },
                  h('div', null, nameTag(w, p), personalityChip(w, p)),
                  h('div', null, ...knownGroups(w, p).map((g) => groupChip(w, g, p))),
                  heartBar(w, p, true),
                ),
                d ? h('span', { class: `b-pop ${d > 0 ? 'pos' : 'neg'}` }, `${d > 0 ? '+' : ''}${Math.round(d)}`) : null,
              );
            }),
          ),
          b ? h('div', { class: 'b-banner' }, h('span', { class: 'b-who' }, b.who), ' used ', h('span', { class: 'b-move' }, `${b.move}!`)) : null,
          h(
            'div',
            { class: 'b-bottom' },
            h(
              'div',
              { class: 'b-me' },
              portrait(w, PLAYER, 64),
              h(
                'div',
                null,
                h('div', { class: 'p-name' }, w.people[PLAYER].name),
                h('div', { class: 'b-energy' }, h('span', { class: 'b-energy-fill', style: `width:${(w.energy / w.settings.energyPerDay) * 100}%` })),
                h('div', { class: 'muted' }, `Energy ${w.energy}/${w.settings.energyPerDay}`),
              ),
            ),
            h(
              'div',
              { class: 'b-box' },
              h('div', { class: 'b-log' }, ...collapse(v.log).slice(-4).map((l, i, all) => h('div', { class: i === all.length - 1 ? 'latest' : '' }, l))),
              recent.length
                ? h('div', { class: 'b-changes' }, ...recent.slice(0, 6).map((c) => h('div', { class: c.delta > 0 ? 'pos' : 'neg' }, `${w.people[c.person].name.split(' ')[0]} ♥ ${c.delta > 0 ? '+' : ''}${Math.round(c.delta)} (${c.cause})`)))
                : null,
              v.over ? h('button', { class: 'big', onclick: done }, 'Back to the hallway (Space)') : menu(),
            ),
          ),
        ),
      );
    };

    /** The move menu. Each button gets a number key, in order. */
    const menu = (): HTMLElement => {
      const opts = moves(w, v);
      const btn = (o: MoveOption | undefined, text: string, cls = '') => {
        if (!o) return null;
        const go = () => o.enabled && act(o.move);
        if (o.enabled) keyed.push(go);
        const n = o.enabled ? keyed.length : null;
        return h('button', { class: `b-act ${cls}`, disabled: !o.enabled, onclick: go }, n ? h('span', { class: 'b-key' }, String(n)) : null, text, o.cost ? h('span', { class: 'b-cost' }, ` ${o.cost}⚡`) : null);
      };
      const answers = opts.flatMap((o) => (o.move.kind === 'answer' ? [{ option: o, answer: o.move.answer }] : []));
      const forTarget = (kind: Move['kind']) => opts.find((o) => o.move.kind === kind && 'target' in o.move && o.move.target === target);
      const groupMoves = opts.flatMap((o) => (o.move.kind === 'bid' || o.move.kind === 'split' ? [o.move] : []));
      const strength = target !== null && w.know.traits[target].includes('strength') ? w.people[target].traits.strength : null;
      const prop = target !== null ? w.people[target].prop : null;
      const firstName = target !== null ? w.people[target].name.split(' ')[0] : '';
      const compliment = (): HTMLElement => {
        const go = () => ((complimenting = !complimenting), draw());
        keyed.push(go);
        return h('button', { class: 'b-act', disabled: w.energy < COST.compliment, onclick: go }, h('span', { class: 'b-key' }, String(keyed.length)), 'Compliment…', h('span', { class: 'b-cost' }, ` ${COST.compliment}⚡`));
      };
      return h(
        'div',
        { class: 'b-menu' },
        answers.length ? h('div', { class: 'b-row' }, ...answers.map((a) => btn(a.option, ANSWER_LABEL[a.answer], 'answer'))) : null,
        target !== null
          ? h(
              'div',
              { class: 'b-row' },
              h('span', { class: 'b-aim' }, `→ ${firstName}`),
              btn(forTarget('chat'), prop ? `Chat about ${prop.replace(/^an? /, 'their ')}` : 'Chat'),
              btn(forTarget('ask'), 'Ask about them'),
              compliment(),
              btn(forTarget('tease'), 'Put them down', 'mean'),
            )
          : null,
        complimenting && target !== null
          ? h(
              'div',
              { class: 'b-row' },
              ...ABILITIES.map((a) => {
                const go = () => act({ kind: 'compliment', target: target!, ability: a });
                keyed.push(go);
                return h('button', { class: `b-act${a === strength ? ' known' : ''}`, onclick: go }, h('span', { class: 'b-key' }, String(keyed.length)), `their ${a}${a === strength ? ' ★' : ''}`);
              }),
            )
          : null,
        groupMoves.length
          ? h(
              'div',
              { class: 'b-row' },
              ...groupMoves.map((m) => {
                const g = w.groups[m.group];
                if (m.kind === 'bid') {
                  return h('button', { class: 'b-act power', onclick: () => act(m) }, `Bid for head of ${g.name} (your support ${Math.round(support(w, g, PLAYER))}, theirs ${Math.round(support(w, g, g.members[0]))})`);
                }
                return h(
                  'button',
                  {
                    class: 'b-act power',
                    onclick: () => {
                      const name = (window.prompt('Name your new group', m.name) ?? '').trim();
                      if (name) act({ ...m, name });
                    },
                  },
                  `Start your own group from ${g.name}`,
                );
              }),
            )
          : null,
        h('div', { class: 'b-row' }, btn(opts.find((o) => o.move.kind === 'leave'), 'Leave')),
      );
    };
    draw();
  });
}
