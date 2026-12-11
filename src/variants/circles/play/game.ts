/**
 * The Circles screens: the Now view (clusters to join), a visit (round by round), the map, the week's
 * summary, and the end of the semester. Plain DOM over the page, no 3D.
 */
import { ABILITIES, type Ability } from '../../../sim/content';
import { fill, h } from '../../../game/ui';
import { PERIOD_NAMES, beginPeriod, finishPeriod, isOver, shownLike, week, type Period } from '../world/day';
import { groupsOf, rankOf, support } from '../world/rank';
import { semesterReport, type WeekSummary } from '../world/standing';
import { PLAYER, type TraitKey, type World } from '../world/types';
import { COST, mainGroup, moves, others, playMove, startVisit, type Answer, type Move, type MoveOption, type Visit } from '../world/visit';
import { LOOK_LABEL } from '../world/looks';
import { Layout, PALETTE, drawMap, knownGroups } from './graph';
import { clearSave, saveGame } from './save';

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

/** The order traits are listed in on a person's card. */
const TRAIT_ORDER: TraitKey[] = ['strength', 'common', 'niceness', 'drive'];

const TRAIT_TEXT: Record<TraitKey, (v: number | string) => string> = {
  niceness: (v) => `Niceness ${typeof v === 'number' && v > 0 ? '+' : ''}${v}`,
  strength: (v) => `Good at ${v}`,
  common: (v) => `In common with you ${v}/3`,
  drive: (v) => `Cares about rank ${v}/2`,
};

export class CirclesGame {
  private layout = new Layout();
  private selectedOnMap: number | null = null;

  constructor(private root: HTMLElement, private w: World) {}

  async run(): Promise<void> {
    document.body.className = 'circles';
    const w = this.w;
    while (!isOver(w)) {
      if (w.period === 0) saveGame(w, this.label());
      const period = beginPeriod(w);
      const joined = await this.nowView(period);
      if (joined !== null) await this.visitView(period.clusters[joined]);
      const summary = finishPeriod(w, period, joined);
      if (summary) await this.weekView(summary);
    }
    clearSave();
    await this.endView();
  }

  private label(): string {
    const w = this.w;
    const d = w.day % w.settings.daysPerWeek;
    return `${w.people[PLAYER].name} · week ${week(w) + 1}, day ${d + 1}`;
  }

  private name(p: number): string {
    return p === PLAYER ? 'You' : this.w.people[p].name;
  }

  // ---------------------------------------------------------------- shared pieces

  private topBar(): HTMLElement {
    const w = this.w;
    const mine = groupsOf(w, PLAYER);
    return h(
      'div',
      { class: 'c-top' },
      h('div', { class: 'c-when' }, `Week ${week(w) + 1} · Day ${(w.day % w.settings.daysPerWeek) + 1} · ${PERIOD_NAMES[w.period] ?? ''}`),
      h('div', { class: 'c-energy', title: 'Energy: moves cost 0–2, and it refills each morning' }, 'Energy ', ...Array.from({ length: w.settings.energyPerDay }, (_, i) => h('span', { class: i < w.energy ? 'dot on' : 'dot' }))),
      h('div', { class: 'c-mine' }, ...(mine.length ? mine.map((g) => this.chip(g.id, PLAYER)) : [h('span', { class: 'muted' }, 'In no group yet')])),
      h('div', { class: 'c-noticed', title: 'Noticed: how much attention your put-downs got you. It counts for nothing.' }, `Noticed ${w.people[PLAYER].noticed}`),
    );
  }

  /** A screen: the top bar, the view's own content, and the map of what you know beside it. */
  private screen(redraw: () => void, ...main: (HTMLElement | null)[]): HTMLElement {
    return h('div', { class: 'c-screen fade-in' }, this.topBar(), h('div', { class: 'c-layout' }, h('div', { class: 'c-main' }, ...main), this.mapPanel(redraw)));
  }

  /** A group chip: the group's name and the person's rank in it. */
  private chip(groupId: number, p: number): HTMLElement {
    const g = this.w.groups[groupId];
    const r = rankOf(g, p);
    return h('span', { class: 'c-chip', style: `background:${PALETTE[g.color]}` }, `${g.name} #${r}${r === 1 ? ' 👑' : ''}`);
  }

  /** A name as people see it, with whether they're a boy or a girl. */
  private who(p: number): HTMLElement {
    if (p === PLAYER) return h('span', null, 'You');
    const person = this.w.people[p];
    const boy = person.gender === 'boy';
    return h('span', null, person.name, h('span', { class: `c-gender ${boy ? 'boy' : 'girl'}` }, boy ? 'he' : 'she'));
  }

  /** What you can tell before you've met someone: their clothes, and any conversation starter. */
  private clues(p: number): HTMLElement | null {
    if (p === PLAYER) return null;
    const person = this.w.people[p];
    return h('div', { class: 'c-clues' }, `👕 ${LOOK_LABEL[person.look]}`, person.prop ? h('span', { class: 'c-prop' }, ` · 💬 ${person.prop}`) : null);
  }

  private heart(p: number): HTMLElement {
    const v = shownLike(this.w, p);
    if (v === null) return h('span', { class: 'c-heart unknown', title: 'You haven’t met them yet' }, '♥ ?');
    return h('span', { class: `c-heart ${v >= 0 ? 'pos' : 'neg'}` }, `♥ ${v > 0 ? '+' : ''}${v}`);
  }

  private traits(p: number): HTMLElement {
    const known = this.w.know.traits[p];
    const t = this.w.people[p].traits;
    return h(
      'div',
      { class: 'c-traits' },
      ...TRAIT_ORDER.map((k) =>
        h('span', { class: known.includes(k) ? 'trait' : 'trait unknown' }, TRAIT_TEXT[k](known.includes(k) ? t[k] : '?')),
      ),
    );
  }

  /** Each person's out-of-sight change in liking for the player this week. */
  private drift(): Map<number, number> {
    const m = new Map<number, number>();
    for (const c of this.w.changes) if (!c.seen) m.set(c.person, (m.get(c.person) ?? 0) + c.delta);
    return m;
  }

  // ---------------------------------------------------------------- the map

  /** The map of everything you know about the school, always beside the main view. */
  private mapPanel(redraw: () => void): HTMLElement {
    const sel = this.selectedOnMap;
    return h(
      'div',
      { class: 'c-side' },
      h('h3', null, 'What you know'),
      drawMap(this.w, this.layout, this.drift(), sel, (id) => ((this.selectedOnMap = id), redraw())),
      sel === null ? this.mapHelp() : this.personPanel(sel, () => ((this.selectedOnMap = null), redraw())),
    );
  }

  private mapHelp(): HTMLElement {
    return h(
      'div',
      { class: 'c-map-help' },
      h('p', null, 'Only people you’ve seen are here. Grey: you know their name, but not their groups yet. Colour: their group (a dot inside for a second one). Bigger: higher rank.'),
      h('p', null, 'Ring: how much they like you. 👑 heads a group, and a red ! is a rival with more support than their head. Lines: friendships you’ve seen. ▲▼: changed their mind about you out of your sight.'),
      h('p', null, 'Click someone to see what you know about them.'),
    );
  }

  private personPanel(p: number, close: () => void): HTMLElement {
    const w = this.w;
    if (!w.know.seen[p]) return h('div', null, h('h3', null, 'Someone you haven’t seen yet'), h('p', null, 'Join more clusters to find out who’s who.'));
    const gs = knownGroups(w, p);
    // How their feelings changed shows only once you've met them, like their ♥.
    const history = w.know.met[p] ? w.changes.filter((c) => c.person === p).slice(-6) : [];
    return h(
      'div',
      null,
      h('h3', null, this.who(p)),
      this.clues(p),
      p === PLAYER ? null : this.heart(p),
      h('div', { class: 'c-chips' }, ...gs.map((g) => this.chip(g.id, p))),
      p === PLAYER ? null : this.traits(p),
      history.length ? h('ul', { class: 'c-history' }, ...history.map((c) => h('li', null, `${c.delta > 0 ? '+' : ''}${Math.round(c.delta)} ${c.cause}`))) : null,
      h('button', { onclick: close }, 'Close'),
    );
  }

  // ---------------------------------------------------------------- now

  private clusterTitle(cluster: number[]): string {
    // Named for a group only once you know at least half of them are in it.
    const people = cluster.filter((p) => p !== PLAYER);
    const g = mainGroup(this.w, cluster);
    const known = g ? people.filter((p) => this.w.know.groups[`${p}:${g.id}`]).length : 0;
    if (!g || known * 2 < people.length) return `${people.length} people`;
    const title = `${g.name} crowd`;
    return title[0].toUpperCase() + title.slice(1);
  }

  private nowView(period: Period): Promise<number | null> {
    return new Promise((resolve) => {
      const draw = () => {
        const w = this.w;
        fill(
          this.root,
          this.screen(
            draw,
            h('h2', null, `${PERIOD_NAMES[w.period]}: who do you go and stand with?`),
            h(
              'div',
              { class: 'c-clusters' },
              ...period.shown.map((i) => {
                const c = period.clusters[i];
                return h(
                  'div',
                  { class: 'c-cluster' },
                  h('h3', null, this.clusterTitle(c)),
                  ...c.map((p) => this.personRow(p)),
                  h('button', { class: 'big', disabled: w.energy <= 0, onclick: () => resolve(i) }, 'Join them'),
                );
              }),
            ),
            h('button', { class: 'c-skip', onclick: () => resolve(null) }, w.energy <= 0 ? 'Out of energy: skip' : 'Keep to yourself this period'),
          ),
        );
      };
      draw();
    });
  }

  private personRow(p: number): HTMLElement {
    const gs = knownGroups(this.w, p);
    return h(
      'div',
      { class: 'c-row' },
      h('span', { class: 'c-name' }, this.who(p)),
      this.heart(p),
      h('span', { class: 'c-chips' }, ...gs.map((g) => this.chip(g.id, p))),
      this.clues(p),
    );
  }

  // ---------------------------------------------------------------- a visit

  private visitView(cluster: number[]): Promise<void> {
    const w = this.w;
    const v = startVisit(w, cluster, true);
    let target = others(v)[0] ?? null;
    let complimenting = false;
    let mark = w.changes.length;
    let recent: { person: number; delta: number; cause: string }[] = [];
    return new Promise((resolve) => {
      const act = (m: Move) => {
        mark = w.changes.length;
        playMove(w, v, m);
        recent = w.changes.slice(mark).filter((c) => c.seen);
        complimenting = false;
        if (target !== null && !v.cluster.includes(target)) target = others(v)[0] ?? null;
        draw();
      };
      const draw = () => {
        const opts = moves(w, v);
        const delta = new Map<number, number>();
        for (const c of recent) delta.set(c.person, (delta.get(c.person) ?? 0) + c.delta);
        fill(
          this.root,
          this.screen(
            draw,
            h('h2', null, `${this.clusterTitle(v.cluster)} · round ${Math.min(v.round + 1, w.settings.roundsPerVisit)} of ${w.settings.roundsPerVisit}`),
            h(
              'div',
              { class: 'c-people' },
              ...others(v).map((p) => {
                const d = delta.get(p);
                return h(
                  'div',
                  { class: `c-person${p === target ? ' selected' : ''}`, onclick: () => ((target = p), (complimenting = false), draw()) },
                  h('div', { class: 'c-name' }, this.who(p)),
                  this.clues(p),
                  this.heart(p),
                  d ? h('span', { class: `c-delta ${d > 0 ? 'pos' : 'neg'}` }, `${d > 0 ? '+' : ''}${Math.round(d)}`) : null,
                  h('div', { class: 'c-chips' }, ...knownGroups(w, p).map((g) => this.chip(g.id, p))),
                  this.traits(p),
                );
              }),
            ),
            h('div', { class: 'c-log' }, ...v.log.slice(-6).map((l, i, all) => h('div', { class: i === all.length - 1 ? 'latest' : '' }, l))),
            recent.length ? h('div', { class: 'c-changes' }, ...recent.slice(0, 8).map((c) => h('div', { class: c.delta > 0 ? 'pos' : 'neg' }, `${this.name(c.person)} ♥ ${c.delta > 0 ? '+' : ''}${Math.round(c.delta)} (${c.cause})`))) : null,
            v.over ? h('button', { class: 'big', onclick: () => resolve() }, 'Move on') : this.moveButtons(opts, target, complimenting, act, () => ((complimenting = !complimenting), draw())),
          ),
        );
      };
      draw();
    });
  }

  private moveButtons(opts: MoveOption[], target: number | null, complimenting: boolean, act: (m: Move) => void, toggleCompliment: () => void): HTMLElement {
    const w = this.w;
    const btn = (o: MoveOption | undefined, text: string, cls = '') =>
      o ? h('button', { class: cls, disabled: !o.enabled, onclick: () => act(o.move) }, `${text}${o.cost ? ` · ${o.cost}⚡` : ''}`) : null;
    const answers = opts.flatMap((o) => (o.move.kind === 'answer' ? [{ option: o, answer: o.move.answer }] : []));
    const forTarget = (kind: Move['kind']) => opts.find((o) => o.move.kind === kind && 'target' in o.move && o.move.target === target);
    const groupMoves = opts.flatMap((o) => (o.move.kind === 'bid' || o.move.kind === 'split' ? [o.move] : []));
    const strength = target !== null && w.know.traits[target].includes('strength') ? w.people[target].traits.strength : null;
    return h(
      'div',
      { class: 'c-moves' },
      answers.length ? h('div', { class: 'c-answers' }, ...answers.map((a) => btn(a.option, ANSWER_LABEL[a.answer], 'answer'))) : null,
      target !== null
        ? h(
            'div',
            { class: 'c-target-moves' },
            h('span', { class: 'muted' }, `With ${this.name(target).split(' ')[0]}:`),
            btn(forTarget('chat'), w.people[target].prop ? `Chat about ${w.people[target].prop.replace(/^an? /, 'their ')}` : 'Chat'),
            btn(forTarget('ask'), 'Ask about them'),
            h('button', { disabled: w.energy < COST.compliment, onclick: toggleCompliment }, `Compliment… · ${COST.compliment}⚡`),
            btn(forTarget('tease'), 'Put them down', 'mean'),
          )
        : null,
      complimenting && target !== null
        ? h(
            'div',
            { class: 'c-abilities' },
            ...ABILITIES.map((a: Ability) =>
              h('button', { class: a === strength ? 'known' : '', onclick: () => act({ kind: 'compliment', target, ability: a }) }, `their ${a}${a === strength ? ' ★' : ''}`),
            ),
          )
        : null,
      groupMoves.length
        ? h(
            'div',
            { class: 'c-group-moves' },
            ...groupMoves.map((m) => {
              const g = w.groups[m.group];
              if (m.kind === 'bid') {
                const mine = Math.round(support(w, g, PLAYER));
                const head = Math.round(support(w, g, g.members[0]));
                return h('button', { class: 'power', onclick: () => act(m) }, `Bid for head of ${g.name} (your support ${mine}, theirs ${head})`);
              }
              return h('button', { class: 'power', onclick: () => {
                const name = (window.prompt('Name your new group', m.name) ?? '').trim();
                if (name) act({ ...m, name });
              } }, `Start your own group from ${g.name}`);
            }),
          )
        : null,
      h('div', null, btn(opts.find((o) => o.move.kind === 'leave'), 'Leave')),
    );
  }

  // ---------------------------------------------------------------- summaries

  private weekView(s: WeekSummary): Promise<void> {
    return new Promise((resolve) => {
      fill(
        this.root,
        h(
          'div',
          { class: 'c-screen c-summary fade-in' },
          h('h2', null, `End of week ${s.week + 1}`),
          h('h3', null, 'How people’s feelings about you changed'),
          s.changes.length
            ? h('ul', null, ...s.changes.map((c) => h('li', null, h('b', null, this.name(c.person)), ` ♥ ${c.delta > 0 ? '+' : ''}${Math.round(c.delta)}. Mostly: ${c.cause}.`)))
            : h('p', null, 'Not much changed this week.'),
          h('h3', null, 'Around school'),
          s.news.length ? h('ul', null, ...s.news.map((n) => h('li', null, n.text))) : h('p', null, 'No takeovers or splits this week.'),
          s.lesson ? h('div', { class: 'c-lesson' }, h('div', { class: 'c-lesson-tag' }, 'Lesson unlocked'), h('h3', null, s.lesson.title), h('p', null, s.lesson.text)) : null,
          h('button', { class: 'big', onclick: () => resolve() }, isOver(this.w) ? 'See how your semester went' : 'On to next week'),
        ),
      );
    });
  }

  private endView(): Promise<void> {
    const r = semesterReport(this.w);
    return new Promise(() => {
      fill(
        this.root,
        h(
          'div',
          { class: 'c-screen c-summary fade-in' },
          h('h2', null, 'Your semester'),
          h('p', null, r.led.length ? `You lead ${r.led.join(' and ')}.` : 'You don’t lead a group (yet).'),
          r.ranks.length ? h('ul', null, ...r.ranks.map((x) => h('li', null, `${x.group}: rank ${x.rank} of ${x.size}`))) : h('p', null, 'You never joined a group.'),
          h('p', null, `Close friends (♥ 60 or more): ${r.friends.length ? r.friends.map((p) => this.name(p)).join(', ') : 'none yet'}.`),
          h('p', null, `People who can’t stand you (♥ −40 or less): ${r.enemies.length ? r.enemies.map((p) => this.name(p)).join(', ') : 'nobody'}.`),
          r.noticed ? h('p', null, `Noticed: ${r.noticed}. It never counted for anything.`) : null,
          r.lessons.length ? h('div', null, h('h3', null, 'What you learned'), ...r.lessons.map((l) => h('div', { class: 'c-lesson' }, h('h3', null, l.title), h('p', null, l.text)))) : null,
          h('button', { class: 'big', onclick: () => location.reload() }, 'Back to the title screen'),
        ),
      );
    });
  }
}
