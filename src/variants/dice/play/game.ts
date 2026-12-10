/**
 * The playable game on the card rules: the screen in the player's seat. The semester (semester.ts) says
 * what happens and asks for choices; this draws the school, the conversation and the cards, and turns
 * clicks into choices.
 */
import { LOOK_WORDS, lookWord } from '../../../game/looks';
import { hallwayGroupSpots, HALLWAY_ENTRANCE } from '../../../game/places';
import type { KnownTone, Person3D, SchoolScene } from '../../../game/scene';
import type { Coach } from '../../../game/tutorial';
import { fill, h } from '../../../game/ui';
import { OPINION_TOPICS, type Look } from '../../../sim/content';
import { shutOut, type EveningCard } from '../cards/day';
import { SHIRT_PROMPTS, transcript } from '../cards/lines';
import { addPlayer, type PlayerProfile } from '../cards/player';
import { BOND_MAX, BOND_MIN, CASUAL_CAP, LEVEL } from '../cards/rules';
import type { Person, Roll, World } from '../cards/types';
import { bond, createWorld, friendsOf, respect } from '../cards/world';
import { byCard, type Option } from './options';
import { GOAL, Semester, WEEKS, levelName, type Change, type Choice, type EveningOption, type Scene, type Seat, type NpcRules, type TalkView, type Topic, type WeekRecap } from './semester';
import { deckOdds } from './table';
import { clearSave, saveGame, saveToday, worldOf, type Logged, type Save, type Today } from './save';
import { cardTitle, shortTitle } from './cardText';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/**
 * How someone feels about the player, at a glance: how far along their Bond is (0 to 1), and a tone —
 * green if they like you (Friendly or more), red if they don't (Cool or less), orange otherwise.
 */
function feeling(b: number): { like: number; tone: KnownTone } {
  return { like: (b - BOND_MIN) / (BOND_MAX - BOND_MIN), tone: b >= LEVEL.friendly ? 'friend' : b <= LEVEL.cool ? 'cool' : 'neutral' };
}

/** The same, as a bar on someone's card. */
function likeBar(b: number): HTMLElement {
  const { like, tone } = feeling(b);
  return h('div', { class: 'like-bar', title: `How much they like you: ${levelName(b)} (♥${b})` }, h('span', { class: `like-fill ${tone}`, style: `width:${Math.round(like * 100)}%` }));
}

/** How a game starts: a new student, or carrying on a saved game. */
export type GameStart = { profile: PlayerProfile; npcs: NpcRules; seed?: number } | { save: Save & { choices: Logged[] } };

export class CardGame implements Seat {
  readonly w: World;
  private readonly pid: number;
  private readonly sem: Semester;
  private hudEl = h('div', { class: 'hud' });
  private panel = h('div', { class: 'panel' });
  /** Today's choices so far, saved after each one; and the saved choices still to replay after a reload. */
  private today: Today = { savedAt: 0, choices: [] };
  private replay: Logged[] = [];
  /** The cafeteria's tables and the hallway's groups today, as the 3D school shows them: clicking one shows who's there. */
  private lunchTables: number[][] = [];
  private hallwayGroups: number[][] = [];
  private modal = h('div', { class: 'modal hidden' });

  constructor(
    root: HTMLElement,
    private school: SchoolScene,
    start: GameStart,
    /** Tips the first time each thing comes up; off unless this is the tutorial. */
    private coach: Coach,
  ) {
    if ('save' in start) {
      this.w = worldOf(start.save);
      this.pid = this.w.playerId;
      this.sem = new Semester(this.w, this.pid, start.save.npcs, start.save.semester);
      this.replay = [...start.save.choices];
    } else {
      this.w = createWorld({ students: 200, seed: start.seed ?? Math.floor(Math.random() * 1e9) });
      this.pid = addPlayer(this.w, start.profile).id;
      this.sem = new Semester(this.w, this.pid, start.npcs);
    }
    this.sem.seat = this;
    school.reset();
    school.setAttract(false);
    fill(root, this.hudEl, this.panel, this.modal);
  }

  async run() {
    this.coach.tip('hud');
    await this.sem.run();
    await this.finale();
  }

  private name = (id: number) => this.sem.name(id);

  // ---------------------------------------------------------------- the seat

  scene(s: Scene) {
    this.sceneTo(s);
  }

  hud() {
    this.markKnown();
    const w = this.w;
    const me = w.people[this.pid];
    fill(
      this.hudEl,
      h('div', { class: 'hud-name' }, me.name),
      h('div', { class: 'hud-day' }, `Week ${Math.floor(w.day / 7) + 1} · ${DAYS[w.day % 7]}`),
      h(
        'div',
        { class: 'hud-row' },
        h('span', { title: 'Energy: cards cost it' }, `⚡ ${me.energy}`),
        h('span', { title: 'Standing: how popular you are' }, `⭐ ${w.standing[this.pid]}`),
        h('span', { title: `Friends you have. There's no limit: the goal for the semester is ${GOAL.friends} Friends and ⭐${GOAL.standing}.` }, `Friends ${friendsOf(w, this.pid).length}`),
        h('span', { class: 'muted small' }, `Goal: ${GOAL.friends} Friends, ⭐${GOAL.standing}`),
      ),
    );
  }

  flash(text: string) {
    this.showPanel('…', h('p', null, text));
  }

  /**
   * Where to go: a list of groups or tables. Choosing one shows who's there and what you know about
   * them first; at lunch, any table in the cafeteria can be clicked too.
   */
  private askChoose(title: string, question: string, groups: number[][], alone: string): Promise<number[] | null> {
    if (title === 'Before school') setTimeout(() => this.coach.tip('beforeSchool'));
    const join = title === 'Lunch' ? 'Sit here' : title === 'Before school' ? 'Walk up to them' : 'Go with them';
    const sc = this.school;
    // The whole room or hallway, to come back to after looking at one group.
    const overview = () => (title === 'Lunch' ? sc.flyTo('cafeteria') : title === 'Before school' ? sc.flyClose(HALLWAY_ENTRANCE.clone().setX(HALLWAY_ENTRANCE.x - 14)) : undefined);
    return new Promise((resolve) => {
      const done = (g: number[] | null) => {
        sc.setPicking(false);
        sc.onTableClick = null;
        sc.onPersonClick = null;
        sc.highlight(null);
        resolve(g);
      };
      const list = () => {
        sc.highlight(null);
        overview();
        this.showPanel(
          title,
          h('p', null, question, h('span', { class: 'muted small' }, title === 'Lunch' ? ' Pick a table to see who’s there, or click one in the cafeteria.' : ' Pick a group to see who’s there, or click someone in the school.')),
          h(
            'div',
            { class: 'option-list' },
            // Pointing at a group lights its people up in the school.
            ...groups.map((g) => h('button', { class: 'option', onclick: () => detail(g), onmouseenter: () => sc.highlight(g), onmouseleave: () => sc.highlight(null) }, this.describeGroup(g))),
          ),
          h('button', { class: 'small-btn', onclick: () => done(null) }, alone),
        );
      };
      // Who's there: lit up, with the camera on them, and everyone's card; then join them or look at another.
      const detail = (g: number[]) => {
        sc.highlight(g);
        const at = sc.centerOf(g);
        if (at) sc.flyClose(at, 18);
        this.showPanel(
          title,
          h('p', null, this.describeGroup(g)),
          h('div', { class: 'people-cards' }, ...g.map((id) => this.personCard(id))),
          h('div', { class: 'row' }, h('button', { class: 'big', onclick: () => done(g) }, join), h('button', { class: 'small-btn', onclick: list }, title === 'Lunch' ? 'Back to tables' : 'Back')),
        );
      };
      // Clicking someone in the school opens their group (or table).
      sc.onPersonClick = (id) => {
        const g = [...groups, ...(title === 'Lunch' ? this.lunchTables : title === 'Before school' ? this.hallwayGroups : [])].find((x) => x.includes(id));
        if (g) detail(g);
      };
      if (title === 'Lunch') {
        sc.setPicking(true);
        sc.onTableClick = (ti) => this.lunchTables[ti]?.length && detail(this.lunchTables[ti]);
      }
      list();
    });
  }

  notice(title: string, text: string): Promise<void> {
    if (this.replaying) return Promise.resolve();
    return new Promise((resolve) => this.showPanel(title, h('p', null, text), h('button', { class: 'big', onclick: () => resolve() }, 'Carry on')));
  }

  private askEvening(options: EveningOption[], grounded: boolean): Promise<EveningCard> {
    setTimeout(() => this.coach.tip('evening'));
    return new Promise((resolve) =>
      this.showPanel(
        'Evening',
        h('p', null, grounded ? 'You’re grounded until your grades come up: no calls, no phone.' : 'How do you spend the evening?'),
        h(
          'div',
          { class: 'hand' },
          ...options.map((o) =>
            h('button', { class: `card${o.ok ? '' : ' disabled'}`, disabled: !o.ok, onclick: () => resolve(o.key) }, h('div', { class: 'card-title' }, o.title), h('div', { class: 'card-blurb' }, o.text)),
          ),
        ),
      ),
    );
  }

  private askDropTopics(topics: Topic[], drop: number): Promise<string[]> {
    setTimeout(() => this.coach.tip('topics'));
    return new Promise((resolve) => {
      const chosen = new Set<string>();
      const done = h('button', { class: 'big', onclick: () => resolve([...chosen]) });
      const update = () => {
        done.disabled = chosen.size !== drop;
        done.textContent = chosen.size === drop ? 'Done' : `Pick ${drop - chosen.size} more to let go`;
      };
      const chip = (t: Topic) => {
        const b = h('button', { class: 'chip topic', onclick: () => (chosen.has(t.key) ? chosen.delete(t.key) : chosen.size < drop && chosen.add(t.key), b.classList.toggle('on', chosen.has(t.key)), update()) }, t.label, t.isNew ? h('span', { class: 'new-tag' }, ' new') : null);
        return b;
      };
      this.showPanel(
        'Stories to pass on',
        h('p', null, `You can keep track of ${topics.length - drop} stories, and you’ve heard ${topics.length}. Which ${drop === 1 ? 'one do' : `${drop} do`} you let go?`),
        h('div', { class: 'row wrap' }, ...topics.map(chip)),
        done,
      );
      update();
    });
  }

  private askListen(v: TalkView, what: string): Promise<'listen' | 'leave'> {
    setTimeout(() => this.coach.tip('listening'));
    return new Promise((resolve) =>
      this.showTalk(
        v,
        h('div', { class: 'listening' }, h('span', null, what, ' '), h('span', { class: 'muted small' }, 'Listening is part of it: you’ll get your turn.')),
        h('div', { class: 'row' }, h('button', { class: 'big', onclick: () => resolve('listen') }, 'Keep listening'), h('button', { class: 'small-btn', onclick: () => resolve('leave') }, 'Leave')),
      ),
    );
  }

  ended(v: TalkView): Promise<void> {
    if (this.replaying) return Promise.resolve();
    return new Promise((resolve) => this.showTalk(v, h('div', { class: 'row' }, h('button', { class: 'big', onclick: () => resolve() }, 'Carry on'))));
  }

  private askMove(v: TalkView, options: Option[]): Promise<Choice | 'leave'> {
    const last = v.s.c.plays.at(-1);
    const groups = byCard(options);
    const replies = groups.filter((g) => g[0].reply);
    const rest = groups.filter((g) => !g[0].reply);
    return new Promise((resolve) => {
      const owner = v.s.c.thread ? this.name(v.s.c.thread.owner) : '';
      this.showTalk(
        v,
        h(
          'div',
          { class: 'hands' },
          replies.length
            ? h(
                'div',
                { class: 'hand-section' },
                h('div', { class: 'hand-head' }, h('b', null, `${owner} is telling you something. What do you say back?`)),
                h('div', { class: 'hand' }, ...replies.map((g) => this.card(g, last?.actor, resolve))),
              )
            : null,
          rest.length
            ? h('div', { class: 'hand-section' }, replies.length ? h('div', { class: 'hand-head' }, h('b', null, 'Or say something else')) : null, h('div', { class: 'hand' }, ...rest.map((g) => this.card(g, last?.actor, resolve))))
            : null,
        ),
        h(
          'div',
          { class: 'row' },
          replies.length && !rest.length ? null : h('button', { class: 'small-btn', onclick: () => resolve(null) }, 'Stay quiet'),
          h('button', { class: 'small-btn', onclick: () => resolve('leave') }, 'Leave'),
          h('span', { class: 'muted small' }, 'Tap ? on a card to turn it over and see how it works.'),
        ),
      );
      this.talkTips(v, replies.length > 0, rest.length > 0, options.some((o) => o.check));
    });
  }

  /**
   * One card: its cost, its name, who to say it to (a button for each, starting on whoever spoke last),
   * the words, and exactly what it does. The ? turns it over to explain how it works and when to play it.
   */
  private card(group: Option[], lastSpeaker: number | undefined, play: (o: Option) => void): HTMLElement {
    let pick = group.find((o) => o.target === lastSpeaker) ?? group[0];
    let flipped = false;
    const el = h('div', { class: `card${pick.reply ? ' reply' : ''}` });
    el.setAttribute('role', 'button');
    const flip = (e: Event) => {
      e.stopPropagation();
      flipped = !flipped;
      draw();
    };
    const draw = () => {
      el.classList.toggle('flipped', flipped);
      const head = [
        h('span', { class: `card-cost${pick.cost ? '' : ' free'}` }, pick.cost ? '⚡'.repeat(pick.cost) : 'free'),
        h('button', { class: 'card-flip', title: flipped ? 'Turn back' : 'How it works', onclick: flip }, flipped ? '↩' : '?'),
        h('div', { class: 'card-title' }, pick.title),
      ];
      if (flipped) return fill(el, ...head, h('div', { class: 'card-help-how' }, pick.help.how), h('div', { class: 'card-help-when' }, h('b', null, 'When: '), pick.help.when));
      fill(
        el,
        ...head,
        group.length > 1
          ? h(
              'div',
              { class: 'targets' },
              ...group.map((o) => h('button', { class: `target${o === pick ? ' on' : ''}`, onclick: (e: Event) => (e.stopPropagation(), (pick = o), draw()) }, this.name(o.target))),
            )
          : pick.target >= 0 && !pick.reply
            ? h('div', { class: 'targets' }, h('span', { class: 'target on' }, this.name(pick.target)))
            : null,
        h('div', { class: 'card-line' }, `“${pick.line.text}”`),
        pick.check ? this.checkLine(pick) : null,
        h('div', { class: 'card-blurb' }, pick.effect),
      );
    };
    draw();
    el.onclick = () => (flipped ? ((flipped = false), draw()) : play(pick));
    return el;
  }

  /** The coach's tips for what's on screen in a conversation, the first time each comes up. */
  private talkTips(v: TalkView, replies: boolean, cards: boolean, dice: boolean) {
    if (cards) this.coach.tip('talking');
    if (dice) this.coach.tip('dice');
    if (replies) this.coach.tip('thread');
    if (v.lessons.size) this.coach.tip('lesson');
    if (v.s.c.private) this.coach.tip('alone');
    if (v.s.c.members.some((m) => m !== this.pid && bond(this.w, this.pid, m) === CASUAL_CAP)) this.coach.tip('oneOnOne');
  }

  async recap(r: WeekRecap) {
    if (this.replaying) return;
    setTimeout(() => this.coach.tip('recap'));
    const delta = (n: number, was: number) => (n > was ? ` (up from ${was})` : n < was ? ` (down from ${was})` : '');
    const names = (ids: number[]) => ids.map(this.name).join(', ');
    await new Promise<void>((resolve) =>
      this.showModal(
        h('h2', null, `Week ${r.week} of ${WEEKS}`),
        h('p', null, h('b', null, `Friends: ${r.friends.length}`), delta(r.friends.length, r.was.friends), r.friends.length ? ` — ${names(r.friends)}` : ''),
        r.close.length ? h('p', null, `Close friends: ${names(r.close)}`) : null,
        r.friendly.length ? h('p', null, `Friendly: ${names(r.friendly.slice(0, 8))}${r.friendly.length > 8 ? ` and ${r.friendly.length - 8} more` : ''}`) : null,
        h('p', null, h('b', null, `Standing: ${'⭐'.repeat(r.standing) || '—'}`), delta(r.standing, r.was.standing)),
        h('p', null, `This week: ${r.met} new people, ${r.threads} real conversation${r.threads === 1 ? '' : 's'} all the way through.`),
        h('p', { class: 'muted' }, `Goal for the semester: ${GOAL.friends} Friends and ⭐${GOAL.standing}.`),
        ...r.tips.map((t) => h('p', { class: 'small' }, `💡 ${t}`)),
        h('button', { class: 'big', onclick: () => resolve() }, r.week >= WEEKS ? 'See how the semester went' : 'Next week'),
      ),
    );
    this.hideModal();
  }

  /**
   * Save at the start of each day; every choice after that is saved too (`decide`), so a reload carries
   * on from exactly where the player was. A failed save doesn't stop play.
   */
  async newDay() {
    const label = `${this.w.people[this.pid].name} · Week ${Math.floor(this.w.day / 7) + 1}, ${DAYS[this.w.day % 7]}`;
    this.today = { savedAt: 0, choices: [] };
    this.today.savedAt = await saveGame(this.w, this.sem.state(), this.sem.npcs, label).catch((e) => (console.warn('Could not save the game', e), 0));
  }

  // ---------------------------------------------------------------- the player's choices, saved as made

  /** Replaying a saved day: there are logged choices left to make. */
  private get replaying(): boolean {
    return this.replay.length > 0;
  }

  /**
   * One choice: replayed from a saved day's log while there is one (if it still fits), otherwise asked,
   * then logged and saved so a reload can replay it.
   */
  private async decide<T>(fromLog: (e: Logged) => T | undefined, ask: () => Promise<T>, toLog: (v: T) => Logged): Promise<T> {
    const next = this.replay.shift();
    if (next) {
      const v = fromLog(next);
      if (v !== undefined) {
        this.today.choices.push(next);
        await this.saveChoices();
        return v;
      }
      // The game changed since this was saved, and the rest of the day doesn't fit any more.
      this.replay = [];
      await this.notice('Your saved game', 'The game has changed since you saved, so the rest of that day couldn’t be replayed. You carry on from here.');
    }
    const v = await ask();
    this.today.choices.push(toLog(v));
    await this.saveChoices();
    return v;
  }

  private async saveChoices() {
    if (this.today.savedAt) await saveToday(this.today).catch((e) => console.warn('Could not save the game', e));
  }

  choose(title: string, question: string, groups: number[][], alone: string): Promise<number[] | null> {
    // The same group: listed, or any table or hallway group (they can be clicked too).
    const same = (ids: number[]) => [...groups, ...this.lunchTables, ...this.hallwayGroups].find((g) => g.length === ids.length && ids.every((id) => g.includes(id)));
    return this.decide(
      (e) => (e.t !== 'choose' ? undefined : e.ids === null ? null : same(e.ids)),
      () => this.askChoose(title, question, groups, alone),
      (g) => ({ t: 'choose', ids: g ? [...g] : null }),
    );
  }

  move(v: TalkView, options: Option[]): Promise<Choice | 'leave'> {
    return this.decide<Choice | 'leave'>(
      (e) => (e.t !== 'move' ? undefined : e.key === null ? null : e.key === 'leave' ? 'leave' : options.find((o) => o.key === e.key && o.target === e.target)),
      () => this.askMove(v, options),
      (c) => ({ t: 'move', key: c === null ? null : c === 'leave' ? 'leave' : c.key, target: c && c !== 'leave' ? c.target : -1 }),
    );
  }

  listen(v: TalkView, what: string): Promise<'listen' | 'leave'> {
    return this.decide(
      (e) => (e.t === 'listen' ? e.choice : undefined),
      () => this.askListen(v, what),
      (choice) => ({ t: 'listen', choice }),
    );
  }

  evening(options: EveningOption[], grounded: boolean): Promise<EveningCard> {
    return this.decide(
      (e) => (e.t === 'evening' ? options.find((o) => o.key === e.key && o.ok)?.key : undefined),
      () => this.askEvening(options, grounded),
      (key) => ({ t: 'evening', key }),
    );
  }

  dropTopics(topics: Topic[], drop: number): Promise<string[]> {
    return this.decide(
      (e) => (e.t === 'drop' && e.keys.every((k) => topics.some((t) => t.key === k)) ? e.keys : undefined),
      () => this.askDropTopics(topics, drop),
      (keys) => ({ t: 'drop', keys }),
    );
  }

  private async finale() {
    await clearSave().catch(() => {});
    const friends = friendsOf(this.w, this.pid);
    const standing = this.w.standing[this.pid];
    const won = this.sem.won;
    await new Promise<void>((resolve) =>
      this.showModal(
        h('h2', null, won ? 'You made it.' : 'The semester’s over.'),
        h('p', null, `You ended with ${friends.length} Friend${friends.length === 1 ? '' : 's'} and ⭐${standing}.`),
        h('p', null, won ? 'You found your people, and people look up to you.' : `The goal was ${GOAL.friends} Friends and ⭐${GOAL.standing}. Want to try again?`),
        h('button', { class: 'big', onclick: () => resolve() }, 'Play again'),
      ),
    );
    location.reload();
  }

  // ---------------------------------------------------------------- the school

  private sceneTo(s: Scene) {
    const sc = this.school;
    this.markKnown();
    if (s.at === 'hallway') {
      this.hallwayGroups = s.groups;
      sc.setTimeOfDay('morning');
      sc.flyClose(HALLWAY_ENTRANCE.clone().setX(HALLWAY_ENTRANCE.x - 14));
      const spots = hallwayGroupSpots(s.groups);
      spots.set(this.pid, { pos: HALLWAY_ENTRANCE.clone(), face: HALLWAY_ENTRANCE.clone().setX(HALLWAY_ENTRANCE.x - 5) });
      sc.setSpots(this.figures(), spots, this.pid);
    } else if (s.at === 'lunch') {
      this.lunchTables = s.tables;
      sc.setTimeOfDay('noon');
      sc.flyTo('cafeteria');
      sc.setSeating(this.figures(), s.tables, this.pid);
      sc.placePlayerAtDoor(this.pid, this.figure(this.w.people[this.pid]));
    } else if (s.at === 'seated') {
      sc.setSeating(this.figures(), s.tables, this.pid);
      sc.markTable(s.tables.indexOf(s.mine));
    } else if (s.at === 'lunchOver') sc.markTable(null);
    else if (s.at === 'hangout') {
      sc.setTimeOfDay('afternoon');
      sc.flyTo('courtyard');
    } else if (s.at === 'saturday') sc.setTimeOfDay('afternoon');
    else {
      sc.setTimeOfDay('evening');
      sc.flyTo('campus');
    }
  }

  /**
   * Name tags in the school over everyone the player has met, with how close they are: green if they
   * like you, red if they don't, blue otherwise.
   */
  private markKnown() {
    const w = this.w;
    const known = new Map<number, { name: string; tone: KnownTone; like: number }>();
    for (let id = 0; id < w.n; id++) {
      if (id === this.pid || !w.met[this.pid * w.n + id]) continue;
      const b = bond(w, this.pid, id);
      known.set(id, { name: `${this.name(id)} · ${levelName(b)} ♥${b}`, ...feeling(b) });
    }
    this.school.setKnown(known);
  }

  // ---------------------------------------------------------------- pieces

  /** The conversation panel: who's here, what's been said, then whatever the player can do. */
  private showTalk(v: TalkView, ...below: (Node | null)[]) {
    const pid = this.pid;
    const who = (id: number) => (id === pid ? 'You' : this.name(id));
    const lines = transcript(v.s.c).flatMap((sp, i) => {
      const roll = v.s.c.plays[i]?.roll;
      const out = [h('div', { class: `line${sp.speaker === pid ? ' mine' : ''}` }, h('span', { class: 'speaker' }, who(sp.speaker)), sp.text, roll ? this.rollChip(roll) : null, this.chips(v.changes.get(i)))];
      if (sp.answer) out.push(h('div', { class: 'line' }, h('span', { class: 'speaker' }, who(sp.answer.speaker)), sp.answer.text));
      const lesson = v.lessons.get(i);
      if (lesson) out.push(h('div', { class: 'line lesson' }, `💡 ${lesson}`));
      return out;
    });
    const transcriptEl = h(
      'div',
      { class: 'transcript' },
      lines.length ? null : h('div', { class: 'line system' }, 'Nobody’s said anything yet.'),
      ...lines,
      v.note ? h('div', { class: 'line system' }, v.note) : null,
    );
    const people = h('div', { class: 'people-cards' }, ...v.s.c.members.filter((m) => m !== pid).map((m) => this.personCard(m)));
    this.showPanel(v.title, people, transcriptEl, ...below);
    this.panel.classList.add('talking');
    transcriptEl.scrollTop = transcriptEl.scrollHeight;
  }

  /**
   * Someone at the table, as far as the player knows them: what anyone can see (their style and shirt),
   * how you get on once you've met, and what you've heard them say they love.
   */
  private personCard(id: number): HTMLElement {
    const w = this.w;
    const p = w.people[id];
    const met = !!w.met[this.pid * w.n + id];
    const b = bond(w, this.pid, id);
    const r = respect(w, id, this.pid);
    const shirt = p.shirt.prompt ? SHIRT_PROMPTS[p.look].name : '';
    const into = this.sem.heardFrom(id);
    return h(
      'div',
      { class: 'person-card' },
      h(
        'div',
        { class: 'person-info' },
        h('div', { class: 'person-name' }, this.name(id)),
        h('div', { class: 'small', title: 'Popularity: where they rank in the school, from ⭐ (the least popular fifth) to ⭐⭐⭐⭐⭐ (the most popular fifth)' }, `Popularity ${'⭐'.repeat(w.standing[id])}`),
        h('div', { class: 'small' }, lookWord(p.look, LOOK_WORDS[p.look][0].toUpperCase() + LOOK_WORDS[p.look].slice(1)), shirt ? ` · ${shirt}` : ''),
        met ? h('div', { class: 'small' }, `${levelName(b)} ♥${b} · respects you ★${r}`) : h('div', { class: 'small muted' }, 'You haven’t talked yet'),
        met ? likeBar(b) : null,
        into.length ? h('div', { class: 'small' }, `Into: ${into.join(', ')}`) : null,
        b === CASUAL_CAP ? h('div', { class: 'small hint' }, 'Stuck at ♥7: Friends need time one-on-one. Invite them to hang out.') : null,
        this.sem.npcs === 'table' ? this.likely(id) : null,
      ),
    );
  }

  /** What a dice card needs, and why: "🎲 7+ · you dress alike +1 · about 7 in 10". */
  private checkLine(o: Option): HTMLElement {
    const check = o.check!;
    const signed = (d: number) => (d > 0 ? `+${d}` : `${d}`);
    return h(
      'div',
      { class: 'card-check' },
      h('div', null, h('b', null, `🎲 Roll ${check.need} or more on two dice`)),
      ...check.mods.map((m) => h('div', { class: m.d > 0 ? 'mod up' : 'mod down' }, `${signed(m.d)} ${m.why}`)),
      h('div', { class: 'odds' }, `Chance: about ${Math.round(o.chance * 10)} in 10`),
    );
  }

  /** A roll as it happened: the two dice, the modifiers, and whether it reached the need. */
  private rollChip(roll: Roll): HTMLElement {
    const mod = roll.check.mods.reduce((t, m) => t + m.d, 0);
    const total = roll.dice[0] + roll.dice[1] + mod;
    const parts = `${roll.dice[0]}+${roll.dice[1]}${mod ? (mod > 0 ? `+${mod}` : `${mod}`) : ''}`;
    return h('span', { class: `roll ${roll.landed ? 'landed' : 'flat'}`, title: roll.check.mods.map((m) => `${m.why} ${m.d > 0 ? '+' : ''}${m.d}`).join(', ') }, ` 🎲 ${parts} = ${total} ${roll.landed ? '✓' : `✗ (needed ${roll.check.need})`}`);
  }

  /**
   * What someone is likely to say on their turn (table rules): one line per card in their deck, most
   * likely first, each with a bar for its chance. The likeliest four show; the rest open on a click.
   */
  private likely(id: number): HTMLElement {
    const odds = deckOdds(this.w, id);
    const row = (d: (typeof odds)[number]) =>
      h(
        'div',
        { class: 'likely-row' },
        h('span', { class: 'likely-name', title: cardTitle(d.key, null) }, shortTitle(d.key)),
        h('span', { class: 'likely-bar' }, h('span', { class: 'likely-fill', style: `width:${Math.round(d.share * 100)}%` })),
        h('span', { class: 'likely-share' }, `${Math.round(d.share * 100)}%`),
      );
    // The likeliest few; the rest open on a click, so the card stays short.
    const SHOWN = 4;
    const el = h('div', { class: 'likely' }, h('div', { class: 'small muted' }, 'Likely to:'), ...odds.slice(0, SHOWN).map(row));
    if (odds.length > SHOWN) {
      const more = h('button', { class: 'likely-more', onclick: () => more.replaceWith(...odds.slice(SHOWN).map(row)) }, `+${odds.length - SHOWN} more`);
      el.append(more);
    }
    return el;
  }

  private chips(changes: Change[] | undefined): HTMLElement | null {
    if (!changes?.length) return null;
    const signed = (d: number) => (d > 0 ? `+${d}` : `${d}`);
    return h(
      'span',
      { class: 'note' },
      ' ',
      changes.map((c) => [c.bond ? `${this.name(c.id)} ♥${signed(c.bond)}` : '', c.respect ? `${this.name(c.id)} ★${signed(c.respect)}` : ''].filter(Boolean).join(', ')).join(' · '),
    );
  }

  /** A group as you'd see it walking up: how many, what they mostly look like, and who you know there. */
  private describeGroup(g: number[]): HTMLElement {
    const w = this.w;
    const known = g.filter((id) => w.met[this.pid * w.n + id]);
    const strangers = g.length - known.length;
    const looks = new Map<Look, number>();
    for (const id of g) looks.set(w.people[id].look, (looks.get(w.people[id].look) ?? 0) + 1);
    // What you'd see from down the hall: how many of each style, in their shirt colors.
    const byLook = [...looks].sort((a, b) => b[1] - a[1]);
    const style =
      g.length === 1
        ? lookWord(byLook[0][0])
        : h('span', null, ...byLook.flatMap(([look, n], i) => [i ? ', ' : '', `${n} `, lookWord(look)]));
    const who = known.map((id) => `${this.name(id)} (${levelName(bond(w, this.pid, id))})`);
    if (strangers) who.push(g.length === 1 ? 'you haven’t met' : `${strangers} ${strangers === 1 ? 'person' : 'people'} you haven’t met`);
    // A table that won't make room says so before you try.
    const shut = shutOut(w, g, this.pid);
    const warning = !shut
      ? null
      : h('div', { class: 'small warn' }, shut.why === 'leader' ? `⚠ ${shut.by.map(this.name).join(' and ')} ${shut.by.length > 1 ? 'run' : 'runs'} this table, and can’t stand you: no room.` : '⚠ Most of them can’t stand you: no room.');
    return h('span', null, h('b', null, g.length === 1 ? 'Someone on their own' : `${g.length} people`), ', ', style, h('br', null), h('span', { class: 'small' }, who.join(', ')), warning);
  }

  private figure(p: Person): Person3D {
    // The 3D figures draw a print on a shirt with a prompt.
    return { id: p.id, gender: p.gender, look: p.look, shirtStyle: p.shirt.prompt ? 'graphic' : 'plain', skin: p.skin, hair: p.hair };
  }

  private figures(): Person3D[] {
    return this.w.people.map((p) => this.figure(p));
  }

  private showPanel(title: string, ...children: (Node | null)[]) {
    this.panel.classList.remove('talking');
    fill(this.panel, h('div', { class: 'panel-title' }, title), ...children);
  }

  private showModal(...children: (Node | null)[]) {
    fill(this.modal, h('div', { class: 'modal-card' }, ...children));
    this.modal.classList.remove('hidden');
  }

  private hideModal() {
    this.modal.classList.add('hidden');
  }
}
