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
import type { Person, World } from '../cards/types';
import { bond, createWorld, friendsOf, respect } from '../cards/world';
import { byCard, type Option } from './options';
import { GOAL, Semester, WEEKS, levelName, type Change, type Choice, type EveningOption, type Scene, type Seat, type NpcRules, type TalkView, type Topic, type WeekRecap } from './semester';
import { PERSONALITY_MEANS, personalityWord, tiesOf } from './knowledge';
import { clearSave, saveGame, saveToday, worldOf, type Logged, type Save, type Today } from './save';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/**
 * How someone feels about the player, at a glance: how far along their Bond is (0 to 1), and a tone —
 * green if they like you (Friendly or more), red if they don't (Cool or less), orange otherwise.
 */
function feeling(b: number): { like: number; tone: KnownTone } {
  return { like: (b - BOND_MIN) / (BOND_MAX - BOND_MIN), tone: b >= LEVEL.friendly ? 'friend' : b <= LEVEL.cool ? 'cool' : 'neutral' };
}

/** The same, as a bar: along the top of someone's card (`like-top`), or on its own. */
function likeBar(b: number, place = ''): HTMLElement {
  const { like, tone } = feeling(b);
  return h('div', { class: `like-bar ${place}`, title: `How much they like you: ${levelName(b)} (♥${b})` }, h('span', { class: `like-fill ${tone}`, style: `width:${Math.round(like * 100)}%` }));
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
  /** Who the player is talking to in a conversation (chosen at the top), and how to change it on this turn. */
  private talkingTo = -1;
  private picking: { to: number; pick: (id: number) => void } | null = null;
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
    const c = v.s.c;
    const last = c.plays.at(-1);
    const others = c.members.filter((m) => m !== this.pid);
    // Who you're talking to: whoever spoke last, if someone has; otherwise whoever you were talking to.
    let to = last && last.actor !== this.pid && others.includes(last.actor) ? last.actor : others.includes(this.talkingTo) ? this.talkingTo : others[0];
    const lastSpeaker = last && last.actor !== this.pid ? last.actor : -1;
    return new Promise((resolve) => {
      const draw = () => {
        this.talkingTo = to;
        // One card per move, said to whoever you're talking to (or to everyone); cards that can't be said
        // to them aren't shown. Replies to a story are always to whoever is telling it.
        const cards = byCard(options).flatMap((g) => {
          const o = g[0].reply ? g[0] : (g.find((x) => x.target === to) ?? (g[0].target < 0 ? g[0] : undefined));
          return o ? [o] : [];
        });
        const replies = cards.filter((o) => o.reply);
        const followOns = lastSpeaker >= 0 ? cards.filter((o) => !o.reply && o.follows) : [];
        const rest = cards.filter((o) => !o.reply && !followOns.includes(o));
        const section = (head: string | null, list: Option[]) =>
          list.length ? h('div', { class: 'hand-section' }, head ? h('div', { class: 'hand-head' }, h('b', null, head)) : null, h('div', { class: 'hand' }, ...list.map((o) => this.card(o, resolve)))) : null;
        const owner = c.thread ? this.name(c.thread.owner) : '';
        this.picking = { to, pick: (id) => ((to = id), draw()) };
        this.showTalk(
          v,
          h(
            'div',
            { class: 'hands' },
            section(`${owner} is telling you something. What do you say back?`, replies),
            section(lastSpeaker >= 0 ? `Follow on from what ${this.name(lastSpeaker)} said` : null, followOns),
            section(replies.length || followOns.length ? 'Or change the subject' : null, rest),
          ),
          h(
            'div',
            { class: 'row' },
            h('span', { class: 'talking-to' }, h('b', null, `Talking to ${this.name(to)}`), others.length > 1 ? ' · click someone above to talk to them instead' : ''),
            replies.length && !rest.length ? null : h('button', { class: 'small-btn', onclick: () => resolve(null) }, 'Stay quiet'),
            h('button', { class: 'small-btn', onclick: () => resolve('leave') }, 'Leave'),
          ),
        );
        this.talkTips(v, replies.length > 0, rest.length > 0);
      };
      draw();
    });
  }

  /**
   * One card: its cost, its name, the words, and what it does (or, if that depends on things you don't
   * know yet, both ways it could go). The ? turns it over to explain how it works and when to play it.
   */
  private card(o: Option, play: (o: Option) => void): HTMLElement {
    let flipped = false;
    const el = h('div', { class: `card${o.reply ? ' reply' : ''}${o.result === 'flat' ? ' flat' : ''}` });
    el.setAttribute('role', 'button');
    const flip = (e: Event) => {
      e.stopPropagation();
      flipped = !flipped;
      draw();
    };
    const draw = () => {
      el.classList.toggle('flipped', flipped);
      const head = [
        h('span', { class: `card-cost${o.cost ? '' : ' free'}` }, o.cost ? '⚡'.repeat(o.cost) : 'free'),
        h('button', { class: 'card-flip', title: flipped ? 'Turn back' : 'How it works', onclick: flip }, flipped ? '↩' : '?'),
        h('div', { class: 'card-title' }, o.title),
      ];
      if (flipped) return fill(el, ...head, h('div', { class: 'card-help-how' }, o.help.how), h('div', { class: 'card-help-when' }, h('b', null, 'When: '), o.help.when));
      fill(el, ...head, h('div', { class: 'card-line' }, `“${o.line.text}”`), h('div', { class: `card-blurb${o.result === 'depends' ? ' depends' : ''}` }, o.effect));
    };
    draw();
    el.onclick = () => (flipped ? ((flipped = false), draw()) : play(o));
    return el;
  }

  /** The coach's tips for what's on screen in a conversation, the first time each comes up. */
  private talkTips(v: TalkView, replies: boolean, cards: boolean) {
    if (cards) this.coach.tip('talking');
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
      const out = [h('div', { class: `line${sp.speaker === pid ? ' mine' : ''}` }, h('span', { class: 'speaker' }, who(sp.speaker)), sp.text, this.chips(v.changes.get(i)))];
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
    // On your turn, clicking someone chooses who you're talking to.
    const picking = this.picking;
    this.picking = null;
    const people = h('div', { class: 'people-cards' }, ...v.s.c.members.filter((m) => m !== pid).map((m) => this.personCard(m, picking ? { selected: m === picking.to, select: () => picking.pick(m) } : undefined)));
    this.showPanel(v.title, people, transcriptEl, ...below);
    this.panel.classList.add('talking');
    transcriptEl.scrollTop = transcriptEl.scrollHeight;
  }

  /**
   * Someone at the table, as far as the player knows them: what anyone can see (their style and shirt),
   * how you get on once you've met, and what you've heard them say they love.
   */
  /**
   * Someone at the table, as far as the player knows them (the fog of war): what anyone can see (their
   * style and shirt); their personality once you've heard them talk; their popularity once you've seen
   * how others treat them; how they feel about you once you've met. Clicking it shows everything you know.
   */
  private personCard(id: number, pick?: { selected: boolean; select: () => void }): HTMLElement {
    const w = this.w;
    const p = w.people[id];
    const k = this.sem.known;
    const met = !!w.met[this.pid * w.n + id];
    const b = bond(w, this.pid, id);
    const r = respect(w, id, this.pid);
    const shirt = p.shirt.prompt ? SHIRT_PROMPTS[p.look].name : '';
    const into = this.sem.heardFrom(id);
    const word = k.personality.has(id) ? personalityWord(p) : null;
    const pop = k.popularity.get(id);
    const info = h('button', { class: 'person-more', title: 'What you know about them', onclick: (e: Event) => (e.stopPropagation(), this.showKnown(id)) }, 'ⓘ');
    const el = h(
      'div',
      { class: `person-card${pick?.selected ? ' selected' : ''}`, title: pick ? 'Talk to them' : 'What you know about them' },
      // How much they like you, along the top: once you've met.
      met ? likeBar(b, 'like-top') : null,
      info,
      h(
        'div',
        { class: 'person-info' },
        h('div', { class: 'person-name' }, this.name(id), word ? h('span', { class: 'personality', title: PERSONALITY_MEANS[word] }, ` · ${word}`) : null),
        h(
          'div',
          { class: 'small', title: 'Popularity: where they rank in the school, from ⭐ (the least popular fifth) to ⭐⭐⭐⭐⭐ (the most popular fifth)' },
          pop ? `Popularity ${'⭐'.repeat(pop.stars)}` : h('span', { class: 'muted' }, 'Popularity ?'),
        ),
        h('div', { class: 'small' }, lookWord(p.look, LOOK_WORDS[p.look][0].toUpperCase() + LOOK_WORDS[p.look].slice(1)), shirt ? ` · ${shirt}` : ''),
        met ? h('div', { class: 'small' }, `${levelName(b)} ♥${b} · respects you ★${r}`) : h('div', { class: 'small muted' }, 'You haven’t talked yet'),
        into.length ? h('div', { class: 'small' }, `Into: ${into.join(', ')}`) : null,
        b === CASUAL_CAP ? h('div', { class: 'small hint' }, 'Stuck at ♥7: Friends need time one-on-one. Invite them to hang out.') : null,
      ),
    );
    el.setAttribute('role', 'button');
    el.onclick = () => (pick ? pick.select() : this.showKnown(id));
    return el;
  }

  /** When something was found out, in words: "today", "Tuesday", or "Tuesday of week 2". */
  private when(day: number): string {
    const w = this.w;
    if (day === w.day) return 'today';
    return Math.floor(day / 7) === Math.floor(w.day / 7) ? DAYS[day % 7] : `${DAYS[day % 7]} of week ${Math.floor(day / 7) + 1}`;
  }

  /** Everything the player knows about someone, with a graph of who they get on with, as far as they've seen. */
  private showKnown(id: number) {
    const w = this.w;
    const p = w.people[id];
    const k = this.sem.known;
    const met = !!w.met[this.pid * w.n + id];
    const word = k.personality.has(id) ? personalityWord(p) : null;
    const pop = k.popularity.get(id);
    const ties = tiesOf(k, id).slice(0, 10);
    const tone = (b: number) => (b >= LEVEL.friendly ? 'friend' : b <= LEVEL.cool ? 'cool' : 'neutral');
    // How one feels about another, said of "they" (they like…) or of someone else (Maya likes…).
    const feel = (b: number, they: boolean) =>
      b >= LEVEL.friends ? (they ? 'are friends with' : 'is friends with')
      : b >= LEVEL.friendly ? (they ? 'like' : 'likes')
      : b <= LEVEL.enemies ? 'can’t stand'
      : b <= LEVEL.cool ? (they ? 'don’t like' : 'doesn’t like')
      : (they ? 'know' : 'knows');
    const lines = ties.map(({ other, from, to }) => {
      const t = from ?? to!;
      const how = t.how === 'heard' ? `heard as gossip, ${this.when(t.day)}` : `saw ${this.when(t.day)}`;
      const said = from ? `They ${feel(from.bond, true)} ${this.name(other)}` : `${this.name(other)} ${feel(to!.bond, false)} them`;
      return h('li', null, h('span', { class: `tie ${tone(t.bond)}` }, '●'), ` ${said} `, h('span', { class: 'muted small' }, `(${how})`));
    });
    this.showModal(
      h('h2', null, this.name(id), word ? h('span', { class: 'personality' }, ` · ${word}`) : null),
      h('p', { class: 'small' }, lookWord(p.look, LOOK_WORDS[p.look]), p.shirt.prompt ? `, in ${SHIRT_PROMPTS[p.look].name}` : ''),
      h('p', null, word ? `${word[0].toUpperCase()}${word.slice(1)}: ${PERSONALITY_MEANS[word]}` : h('span', { class: 'muted' }, 'You haven’t heard them talk yet, so you don’t know what they’re like.')),
      h('p', null, pop ? `Popularity ${'⭐'.repeat(pop.stars)} (as of ${this.when(pop.day)})` : h('span', { class: 'muted' }, 'Popularity: you haven’t seen how others treat them yet.')),
      met ? h('div', null, h('p', null, `How they feel about you: ${levelName(bond(w, this.pid, id))} ♥${bond(w, this.pid, id)}`), likeBar(bond(w, this.pid, id))) : h('p', { class: 'muted' }, 'You haven’t talked yet.'),
      this.sem.heardFrom(id).length ? h('p', null, `Into: ${this.sem.heardFrom(id).join(', ')}`) : null,
      h('h3', null, 'Who they get on with'),
      ties.length ? this.tieGraph(id, ties.map((t) => ({ other: t.other, bond: (t.from ?? t.to!).bond, heard: (t.from ?? t.to!).how === 'heard' }))) : null,
      ties.length ? h('ul', { class: 'ties' }, ...lines) : h('p', { class: 'muted' }, 'Nothing yet. Watch who they talk to, and listen to gossip.'),
      h('button', { class: 'big', onclick: () => this.hideModal() }, 'Close'),
    );
  }

  /** A little picture of someone's ties: them in the middle, the people around them, a colored line for each. */
  private tieGraph(id: number, ties: { other: number; bond: number; heard: boolean }[]): SVGSVGElement {
    const ns = 'http://www.w3.org/2000/svg';
    const el = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, text?: string) => {
      const e = document.createElementNS(ns, tag);
      for (const [a, v] of Object.entries(attrs)) e.setAttribute(a, String(v));
      if (text) e.textContent = text;
      return e;
    };
    const size = 300;
    const c = size / 2;
    const svg = el('svg', { viewBox: `0 0 ${size} ${size}`, width: size, height: size, class: 'tie-graph' });
    const color = (b: number) => (b >= LEVEL.friendly ? '#2f9e6e' : b <= LEVEL.cool ? '#d9483b' : '#e8912d');
    ties.forEach((t, i) => {
      const a = (i / ties.length) * Math.PI * 2 - Math.PI / 2;
      const x = c + Math.cos(a) * 110;
      const y = c + Math.sin(a) * 110;
      svg.append(el('line', { x1: c, y1: c, x2: x, y2: y, stroke: color(t.bond), 'stroke-width': 4, 'stroke-dasharray': t.heard ? '6 5' : '' }));
      svg.append(el('circle', { cx: x, cy: y, r: 6, fill: color(t.bond) }));
      svg.append(el('text', { x, y: y + (y < c ? -10 : 18), 'text-anchor': 'middle', 'font-size': 12 }, this.name(t.other)));
    });
    svg.append(el('circle', { cx: c, cy: c, r: 10, fill: '#1d2433' }));
    svg.append(el('text', { x: c, y: c + 26, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 'bold' }, this.name(id)));
    return svg;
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
