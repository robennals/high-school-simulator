/**
 * Hallways: the game's screens. A top bar; the stage (the schoolyard you walk around, or a conversation
 * played as a battle); and "What you know" beside it. Then each week's summary and the semester's end.
 */
import { fill, h } from '../../../game/ui';
import { PERIOD_NAMES, beginPeriod, finishPeriod, isOver, week } from '../world/day';
import { groupsOf } from '../world/rank';
import { semesterReport, type WeekSummary } from '../world/standing';
import { PLAYER, type World } from '../world/types';
import { battle } from './battle';
import { KnowPanel } from './know';
import { groupChip } from './people';
import { clearSave, saveGame } from './save';
import { walk } from './schoolyard';

export class HallwaysGame {
  private know: KnowPanel;
  private top = h('div', { class: 'h-top' });
  private stage = h('div', { class: 'h-stage' });
  private side = h('div', { class: 'h-side' });

  constructor(private root: HTMLElement, private w: World) {
    this.know = new KnowPanel(w, () => this.refresh());
  }

  async run(): Promise<void> {
    document.body.className = 'hallways';
    const w = this.w;
    while (!isOver(w)) {
      if (w.period === 0) saveGame(w, this.label());
      const period = beginPeriod(w);
      this.layout();
      const joined = await walk(this.stage, w, period);
      if (joined !== null) await battle(this.stage, w, period.clusters[joined], () => this.refresh());
      const summary = finishPeriod(w, period, joined);
      if (summary) await this.weekView(summary);
    }
    clearSave();
    await this.endView();
  }

  /** Put the screen's three parts in place (after a summary screen replaced them). */
  private layout(): void {
    fill(this.root, h('div', { class: 'h-screen' }, this.top, h('div', { class: 'h-layout' }, this.stage, this.side)));
    this.refresh();
  }

  /** Redraw the top bar and "What you know" after anything changes. */
  private refresh(): void {
    const w = this.w;
    const mine = groupsOf(w, PLAYER);
    fill(
      this.top,
      h('div', { class: 'h-when' }, `Week ${week(w) + 1} · Day ${(w.day % w.settings.daysPerWeek) + 1} · ${PERIOD_NAMES[w.period] ?? ''}`),
      h('div', { class: 'h-energy', title: 'Energy: moves cost 0–2, and it refills each morning' }, 'Energy ', ...Array.from({ length: w.settings.energyPerDay }, (_, i) => h('span', { class: i < w.energy ? 'dot on' : 'dot' }))),
      h('div', { class: 'h-mine' }, ...(mine.length ? mine.map((g) => groupChip(w, g, PLAYER)) : [h('span', { class: 'muted' }, 'In no group yet')])),
      h('div', { class: 'h-noticed', title: 'Noticed: how much attention your put-downs got you. It counts for nothing.' }, `Noticed ${w.people[PLAYER].noticed}`),
    );
    fill(this.side, this.know.render());
  }

  private label(): string {
    const w = this.w;
    return `${w.people[PLAYER].name} · week ${week(w) + 1}, day ${(w.day % w.settings.daysPerWeek) + 1}`;
  }

  private name(p: number): string {
    return p === PLAYER ? 'You' : this.w.people[p].name;
  }

  private weekView(s: WeekSummary): Promise<void> {
    return new Promise((resolve) => {
      fill(
        this.root,
        h(
          'div',
          { class: 'h-screen h-summary fade-in' },
          h('h2', null, `End of week ${s.week + 1}`),
          h('h3', null, 'How people’s feelings about you changed'),
          s.changes.length
            ? h('ul', null, ...s.changes.map((c) => h('li', null, h('b', null, this.name(c.person)), ` ♥ ${c.delta > 0 ? '+' : ''}${Math.round(c.delta)}. Mostly: ${c.cause}.`)))
            : h('p', null, 'Not much changed this week.'),
          h('h3', null, 'Around school'),
          s.news.length ? h('ul', null, ...s.news.map((n) => h('li', null, n.text))) : h('p', null, 'No takeovers or splits this week.'),
          s.lesson ? h('div', { class: 'h-lesson' }, h('div', { class: 'h-lesson-tag' }, 'Lesson unlocked'), h('h3', null, s.lesson.title), h('p', null, s.lesson.text)) : null,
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
          { class: 'h-screen h-summary fade-in' },
          h('h2', null, 'Your semester'),
          h('p', null, r.led.length ? `You lead ${r.led.join(' and ')}.` : 'You don’t lead a group (yet).'),
          r.ranks.length ? h('ul', null, ...r.ranks.map((x) => h('li', null, `${x.group}: rank ${x.rank} of ${x.size}`))) : h('p', null, 'You never joined a group.'),
          h('p', null, `Close friends (♥ 60 or more): ${r.friends.length ? r.friends.map((p) => this.name(p)).join(', ') : 'none yet'}.`),
          h('p', null, `People who can’t stand you (♥ −40 or less): ${r.enemies.length ? r.enemies.map((p) => this.name(p)).join(', ') : 'nobody'}.`),
          r.noticed ? h('p', null, `Noticed: ${r.noticed}. It never counted for anything.`) : null,
          r.lessons.length ? h('div', null, h('h3', null, 'What you learned'), ...r.lessons.map((l) => h('div', { class: 'h-lesson' }, h('h3', null, l.title), h('p', null, l.text)))) : null,
          h('button', { class: 'big', onclick: () => location.reload() }, 'Back to the title screen'),
        ),
      );
    });
  }
}
