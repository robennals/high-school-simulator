/**
 * A semester with the player in it, as a series of choices. The school runs on its own (src/cards);
 * the semester stops for the player's choices: who to stand with before school, where to sit at lunch,
 * what to say each moment, and how to spend the evening. Every Sunday it sums up the week.
 *
 * Whoever makes the choices sits in the player's `Seat`: the screen (game.ts), or a bot that plays a
 * whole semester in a second (src/variants/fog/headless/cards-play.ts), so how winnable the game is can be measured.
 */
import { convoOver, intentsFor, openConvo, takeMoment, turnRank, type ConvoOptions, type Moment, type Session } from '../cards/convo';
import { drawMove, nextRound, owedTurn } from './table';
import { hearStories, noKnowledge, noteTie, type Knowledge } from './knowledge';
import {
  afterSchool,
  shutOut,
  classes,
  conversations,
  endDay,
  hallwayGroups,
  isGrounded,
  lunchTables,
  makesRoom,
  runHallway,
  runLunch,
  saturday,
  spendEvening,
  startDay,
  type EveningCard,
} from '../cards/day';
import type { Intent } from '../cards/policy';
import { CASUAL_CAP, ENERGY_WAKE, ENERGY_WAKE_PHONE, ENERGY_WAKE_RESTED, LEVEL, MOMENTS, STORIES_KEPT } from '../cards/rules';
import { storyChoices } from '../cards/cards';
import { topicLabel } from './cardText';
import { threadMissKind, type MissKind, type ThreadMove } from '../cards/threads';
import type { Play, World } from '../cards/types';
import { OPINION_TOPICS } from '../../../sim/content';
import { PERIODS, bond, friendsOf, respect } from '../cards/world';
import { playerIntent, playerOptions, type Option } from './options';

export const WEEKS = 16;
/** The semester's goal, shown all the way through. */
export const GOAL = { friends: 3, standing: 3 };

/** The name for each Bond level. */
export function levelName(b: number): string {
  if (b >= LEVEL.close) return 'Close friends';
  if (b >= LEVEL.friends) return 'Friends';
  if (b >= LEVEL.friendly) return 'Friendly';
  if (b >= LEVEL.acquaintances) return 'Acquaintances';
  if (b > LEVEL.cool) return 'Strangers';
  if (b > LEVEL.enemies) return 'Cool';
  return 'Enemies';
}

/** A change to show next to a line: who, and by how much. */
export interface Change {
  id: number;
  bond: number;
  respect: number;
}

/** The player's choice for a moment: a card, or staying quiet (null). */
export type Choice = Option | null;

/** A conversation the player is in, as it stands. */
export interface TalkView {
  title: string;
  s: Session;
  /** A word about the last moment, such as who got to talk first. */
  note: string;
  /** What changed for the player after each line, by line. */
  changes: ReadonlyMap<number, Change[]>;
  /** What a thread move teaches, after the line that made it. */
  lessons: ReadonlyMap<number, string>;
}

/** A story to pass on, for choosing which to keep. */
export interface Topic {
  key: string;
  label: string;
  /** New since the last time the player chose. */
  isNew: boolean;
}

export interface EveningOption {
  key: EveningCard;
  title: string;
  text: string;
  ok: boolean;
}

export interface WeekRecap {
  week: number;
  friends: number[];
  close: number[];
  friendly: number[];
  standing: number;
  was: { friends: number; standing: number };
  met: number;
  threads: number;
  tips: string[];
}

/** Who decides what others say in the player's conversations. */
export type NpcRules = 'ai' | 'table';

/** Where the day has got to, for the screen. */
export type Scene =
  | { at: 'hallway'; groups: number[][] }
  | { at: 'lunch'; tables: number[][] }
  | { at: 'seated'; tables: number[][]; mine: number[] }
  | { at: 'lunchOver' }
  | { at: 'hangout' }
  | { at: 'saturday' }
  | { at: 'evening' };

/** What a semester remembers beyond the world: what the player has heard, and how the week is going. */
export interface SemesterState {
  heard: Map<number, Set<string>>;
  known?: Knowledge;
  offered: Set<string>;
  week: { threads: number; met: number; misses: number; wraps: number };
  startOfWeek: { friends: number; standing: number };
}

export interface Seat {
  /** A new day is about to start: the screen saves the game here. */
  newDay?(): Promise<void>;
  /** The day has moved on (the screen moves the camera); `hud` says the numbers may have changed. */
  scene?(s: Scene): void;
  hud?(): void;
  /** A passing remark that needs no answer. */
  flash?(text: string): void;
  /**
   * More stories than you can keep track of: choose `drop` of these to let go. Without this, the rule
   * keeps the newest.
   */
  dropTopics?(topics: Topic[], drop: number): Promise<string[]>;
  /** A choice among groups of people, or going it alone (null). */
  choose(title: string, question: string, groups: number[][], alone: string): Promise<number[] | null>;
  notice(title: string, text: string): Promise<void>;
  evening(options: EveningOption[], grounded: boolean): Promise<EveningCard>;
  /** The player's turn to say something, or not. */
  move(v: TalkView, options: Option[]): Promise<Choice | 'leave'>;
  /** Someone else has the floor: `what` says who's doing what. */
  listen(v: TalkView, what: string): Promise<'listen' | 'leave'>;
  /** The conversation is over; `v.note` says how it ended. */
  ended(v: TalkView): Promise<void>;
  recap(r: WeekRecap): Promise<void>;
}

export class Semester {
  private changes = new Map<number, Change[]>();
  /** What the player has heard each person say they love: hobbies they talked about, things they said they love. */
  private heard = new Map<number, Set<string>>();
  /** Everything else the player has found out about people (knowledge.ts): the fog of war. */
  readonly known: Knowledge = noKnowledge();
  private lessons = new Map<number, string>();
  private week = { threads: 0, met: 0, misses: 0, wraps: 0 };
  private startOfWeek = { friends: 0, standing: 3 };
  /**
   * First names more than one student has (those people get their last initial too), and first names
   * with an initial more than one has (those get their whole last name).
   */
  private shared: Set<string>;
  /** Topics the player has already seen in a choice of what to keep: they're only asked about new ones. */
  private offered = new Set<string>();
  seat!: Seat;

  constructor(
    readonly w: World,
    readonly pid: number,
    /** Who decides what others say in the player's conversations: their AI, or the table rules (table.ts). */
    readonly npcs: NpcRules = 'ai',
    /** Carry on a saved game. */
    saved?: SemesterState,
  ) {
    const seen = new Set<string>();
    this.shared = new Set();
    for (const p of w.people) {
      const [first, last] = p.name.split(' ');
      for (const key of [first, `${first} ${last[0]}`]) {
        if (seen.has(key)) this.shared.add(key);
        seen.add(key);
      }
    }
    this.startOfWeek.standing = w.standing[pid];
    if (saved) {
      this.heard = saved.heard;
      // Older saves have no knowledge yet.
      if (saved.known) Object.assign(this.known, saved.known);
      this.offered = saved.offered;
      this.week = saved.week;
      this.startOfWeek = saved.startOfWeek;
    }
  }

  /** What the semester keeps track of beyond the world, for saving the game. */
  state(): SemesterState {
    return { heard: this.heard, offered: this.offered, week: this.week, startOfWeek: this.startOfWeek, known: this.known };
  }

  /** Someone's first name, with their last initial when another student has the same one. */
  name = (id: number): string => {
    const [first, last] = this.w.people[id].name.split(' ');
    if (id === this.pid || !this.shared.has(first)) return first;
    return this.shared.has(`${first} ${last[0]}`) ? `${first} ${last}` : `${first} ${last[0]}.`;
  };

  get done(): boolean {
    return this.w.day >= WEEKS * 7;
  }

  get won(): boolean {
    return friendsOf(this.w, this.pid).length >= GOAL.friends && this.w.standing[this.pid] >= GOAL.standing;
  }

  async run() {
    while (!this.done) await this.day();
  }

  async day() {
    const w = this.w;
    await this.seat.newDay?.();
    const dow = startDay(w);
    this.seat.hud?.();
    if (dow < 5) {
      await this.beforeSchool();
      classes(w, 0, 3);
      await this.lunch();
      classes(w, 3, PERIODS);
      afterSchool(w, dow);
      await this.hangouts();
    } else if (dow === 5) await this.saturday();
    await this.evening(dow);
    await this.keepUp();
    // Stories picked up today (the phone counts) say something about who gets on with whom.
    hearStories(w, this.known, this.pid);
    endDay(w);
    if (dow === 6) await this.recap();
  }

  /** Before school: everyone's in little groups along the hallway. Walk up to one, or stand on your own. */
  private async beforeSchool() {
    const w = this.w;
    const groups = hallwayGroups(w);
    this.seat.scene?.({ at: 'hallway', groups });
    const shown = this.pickable(groups.filter((g) => g.length > 0), 6);
    const choice = await this.seat.choose('Before school', 'People are standing around in little groups. Who do you walk up to?', shown, 'Stand on your own');
    let mine: number[] | undefined;
    if (choice && makesRoom(w, choice, this.pid)) {
      choice.push(this.pid);
      mine = choice;
    } else if (choice) this.seat.flash?.('They don’t really make room for you.');
    runHallway(w, groups, mine);
    if (mine) await this.talk('Before school', mine, [], MOMENTS.hallway, {}, 'The bell rings.');
  }

  /** Lunch: pick a table. A table of strangers might not make room. */
  private async lunch() {
    const w = this.w;
    const tables = lunchTables(w);
    this.seat.scene?.({ at: 'lunch', tables });
    // Tables fill up, so a full one is fine too: the player pulls up a chair (a big table splits into
    // two conversations anyway).
    const shown = this.pickable(
      tables.filter((t) => t.length > 0),
      7,
    );
    let mine: number[] | undefined;
    for (let tries = 0; tries < 2 && !mine; tries++) {
      const choice = await this.seat.choose('Lunch', tries ? 'They didn’t make room. Try another table?' : 'Where do you sit?', shown, 'Sit by yourself');
      if (!choice) break;
      if (makesRoom(w, choice, this.pid)) mine = choice;
      // Any table can be picked in the cafeteria, listed or not; a table that turned you away isn't offered again.
      else if (shown.includes(choice)) shown.splice(shown.indexOf(choice), 1);
    }
    if (!mine) {
      mine = [this.pid];
      tables.push(mine);
    } else mine.push(this.pid);
    this.seat.scene?.({ at: 'seated', tables, mine });
    runLunch(w, tables, mine);
    if (mine.length === 1) {
      await this.seat.notice('Lunch', 'You eat on your own and look at your phone.');
      return;
    }
    // A big table splits into two conversations: you're in one, and can hear the other.
    const parts = conversations(mine);
    const yours = parts.find((p) => p.includes(this.pid))!;
    for (const other of parts) if (other !== yours && other.length >= 2) runOthers(w, other, yours, MOMENTS.lunch);
    await this.talk(
      'Lunch',
      yours,
      mine.filter((x) => !yours.includes(x)),
      MOMENTS.lunch,
      {},
      'The bell rings.',
    );
    this.seat.scene?.({ at: 'lunchOver' });
  }

  /** After school: anyone who said yes to your invite. */
  private async hangouts() {
    const w = this.w;
    const pair = w.hangouts.find(([a, b]) => a === this.pid || b === this.pid);
    if (!pair || isGrounded(w, this.pid)) return;
    const other = pair[0] === this.pid ? pair[1] : pair[0];
    this.seat.scene?.({ at: 'hangout' });
    await this.talk(`Hanging out with ${this.name(other)}`, [this.pid, other], [], MOMENTS.hangout, { private: true }, 'It’s time to head home.');
  }

  /** Saturday: get together with friends, or have a quiet one. */
  private async saturday() {
    const w = this.w;
    saturday(w);
    const friends = friendsOf(w, this.pid);
    this.seat.scene?.({ at: 'saturday' });
    if (!friends.length || isGrounded(w, this.pid)) {
      await this.seat.notice('Saturday', friends.length ? 'You’re grounded until your grades come up.' : 'Nobody to hang out with yet. You have a quiet Saturday.');
      return;
    }
    const choice = await this.seat.choose(
      'Saturday',
      'Want to get together with someone?',
      friends.slice(0, 6).map((f) => [f]),
      'Stay home',
    );
    if (choice) await this.talk(`Saturday with ${this.name(choice[0])}`, [this.pid, choice[0]], [], MOMENTS.weekend, { private: true }, 'It’s getting late.');
  }

  /** The evening: one day card. */
  private async evening(dow: number) {
    const w = this.w;
    this.seat.scene?.({ at: 'evening' });
    const friends = friendsOf(w, this.pid);
    const grounded = isGrounded(w, this.pid);
    const options: EveningOption[] = [
      { key: 'homework', title: 'Homework', text: 'Grades up a step.', ok: true },
      { key: 'friends', title: 'Call friends', text: friends.length ? 'A short private call with up to two Friends.' : 'You need a Friend to call.', ok: friends.length > 0 && !grounded },
      { key: 'practice', title: 'Practice', text: 'Two practices earn a new card for your best skill, or a hobby you get really into.', ok: true },
      { key: 'rest', title: 'Rest', text: `Wake up with ${ENERGY_WAKE_RESTED}⚡ instead of ${ENERGY_WAKE}.`, ok: true },
      { key: 'phone', title: 'Phone', text: `Catch up on what everyone’s saying (a story to tell). Wake up with ${ENERGY_WAKE_PHONE}⚡.`, ok: !grounded },
    ];
    const choice = await this.seat.evening(options, grounded);
    const call = spendEvening(w, this.pid, choice, dow, friends.slice(0, 2));
    if (call.length) await this.talk('Calling friends', [this.pid, ...call], [], MOMENTS.call, { private: true }, 'You hang up.');
  }

  /** At the end of the day, if a new story won't fit in the ones the player keeps track of, they choose. */
  private async keepUp() {
    const choices = storyChoices(this.w, this.pid);
    const fresh = choices.slice(STORIES_KEPT).filter((k) => !this.offered.has(k));
    if (!fresh.length || !this.seat.dropTopics) return;
    const topics = choices.map((key) => ({ key, label: topicLabel(this.w, this.pid, key), isNew: !this.offered.has(key) }));
    for (const k of choices) this.offered.add(k);
    const drop = await this.seat.dropTopics(topics, choices.length - STORIES_KEPT);
    for (const k of drop) this.w.people[this.pid].dropped.add(k);
  }

  // ---------------------------------------------------------------- talking

  /** A conversation the player is in, one moment at a time. */
  private async talk(title: string, members: number[], onlookers: number[], moments: number, opts: ConvoOptions, end: string) {
    if (this.npcs === 'table') return this.talkByTable(title, members, onlookers, moments, opts, end);
    const w = this.w;
    const s = openConvo(w, members, onlookers, moments, opts);
    this.changes.clear();
    this.lessons.clear();
    for (const id of members) if (id !== this.pid && !w.met[this.pid * w.n + id]) this.week.met++;
    const view = (note: string): TalkView => ({ title, s, note, changes: this.changes, lessons: this.lessons });
    let note = '';
    while (!convoOver(s)) {
      const intents = intentsFor(w, s);
      const options = playerOptions(w, s, this.name, this.known);
      // Only what would come first: the player gets ties, so every card shown gets said, unless
      // someone jumps in. With nothing that would, the player listens.
      const next = this.nextUp(s, intents);
      let usable = options.filter((o) => !next || turnRank(w, s.c, this.pid, o.key) >= next.rank);
      // When someone is telling the player something (just the two of them, or they've started
      // following it), the only fair moves are the replies: anything else would be ignoring them.
      if (this.toldToMe(s) && usable.some((o) => o.reply)) usable = usable.filter((o) => o.reply);
      let choice: Choice | 'leave';
      if (usable.length || !next) choice = await this.seat.move(view(note), usable);
      else choice = (await this.seat.listen(view(note), this.listening(s, next.id))) === 'leave' ? 'leave' : null;
      if (choice === 'leave') break;
      intents.set(this.pid, playerIntent(choice));
      const moment = this.moment(s, members, intents);
      // Only someone whose turn it was more (answering, or telling a story) can go before the player.
      if (moment.kind === 'play') note = choice && moment.speaker !== this.pid ? `It was ${this.name(moment.speaker)}’s turn to talk. You can try again.` : '';
      else note = 'Nobody says anything. It’s a bit awkward.';
    }
    this.noticeFriends(members);
    await this.seat.ended(view(end));
  }

  /**
   * A conversation under the table rules (table.ts): the player's turn, then one of the others, and
   * round again. The others draw from their decks.
   */
  private async talkByTable(title: string, members: number[], onlookers: number[], moments: number, opts: ConvoOptions, end: string) {
    const w = this.w;
    const s = openConvo(w, members, onlookers, moments, opts);
    this.changes.clear();
    this.lessons.clear();
    for (const id of members) if (id !== this.pid && !w.met[this.pid * w.n + id]) this.week.met++;
    const view = (note: string): TalkView => ({ title, s, note, changes: this.changes, lessons: this.lessons });
    let other = -1;
    let note = '';
    // Their turn: what they draw (or, if they're owed one, their answer). Staying quiet when nobody else has
    // anything to say either is an awkward silence.
    const theirTurn = (id: number) => {
      const theirs = id >= 0 ? drawMove(w, s, id) : null;
      const moment = this.moment(s, members, new Map(theirs && theirs.urgency ? [[id, theirs]] : []));
      note = moment.kind === 'silence' ? 'Nobody says anything. It’s a bit awkward.' : '';
    };
    while (!convoOver(s)) {
      // Anyone owed a turn takes it first: an answer, or the next part of their story.
      const owed = owedTurn(w, s);
      if (owed >= 0) {
        theirTurn(owed);
        continue;
      }
      const options = playerOptions(w, s, this.name, this.known);
      const usable = this.toldToMe(s) && options.some((o) => o.reply) ? options.filter((o) => o.reply) : options;
      const choice = await this.seat.move(view(note), usable);
      if (choice === 'leave') break;
      if (choice) this.moment(s, members, new Map([[this.pid, playerIntent(choice)]]));
      if (convoOver(s)) break;
      // Whoever the player spoke to answers first; then it's the next person round the table's turn.
      const answer = owedTurn(w, s);
      if (answer >= 0) theirTurn(answer);
      if (convoOver(s)) break;
      other = nextRound(w, s, other);
      if (other !== answer) theirTurn(other);
    }
    this.noticeFriends(members);
    await this.seat.ended(view(end));
  }

  /** After a group conversation: the player noticed who there are friends with each other. */
  private noticeFriends(members: number[]) {
    const w = this.w;
    if (members.length < 3) return;
    for (const a of members)
      for (const b of members)
        if (a !== b && a !== this.pid && b !== this.pid && bond(w, a, b) >= LEVEL.friends) noteTie(this.known, a, b, { bond: bond(w, a, b), day: w.day, how: 'saw' });
  }

  /** Play one moment of the player's conversation, and note what it meant for them. */
  private moment(s: Session, members: number[], intents: ReadonlyMap<number, Intent>): Moment {
    const before = this.snapshot(members);
    const lines = s.c.plays.length;
    const moment = takeMoment(this.w, s, intents);
    if (moment.kind === 'play') {
      this.hear(moment.play, s.c.members.length);
      const changes = this.diff(before);
      if (changes.length) this.changes.set(lines, changes);
      const t = moment.play.thread;
      if (moment.speaker === this.pid && t && t.friend === this.pid) {
        if (t.move === 'wrap') this.week.wraps++;
        else if (typeof t.move === 'number') this.week.misses++;
      }
      if (t?.turn === 6 && (t.owner === this.pid || t.friend === this.pid)) this.week.threads++;
      const lesson = t && (t.owner === this.pid || t.friend === this.pid) ? this.lesson(t) : '';
      if (lesson) this.lessons.set(lines, lesson);
    }
    this.seat.hud?.();
    return moment;
  }

  /**
   * Who'd speak first if the player didn't, and how strongly it's their turn (see `turnRank`): someone
   * answering what was just said, or telling a story, comes before anyone starting something new.
   */
  private nextUp(s: Session, intents: ReadonlyMap<number, Intent>): { id: number; rank: number } | null {
    let best: { id: number; rank: number } | null = null;
    for (const [id, intent] of intents) {
      if (intent.urgency === 0) continue;
      const rank = turnRank(this.w, s.c, id, intent.key);
      if (!best || rank > best.rank) best = { id, rank };
    }
    return best;
  }

  /** Whether someone is telling the player something, so that anything but a reply would ignore them. */
  private toldToMe(s: Session): boolean {
    const t = s.c.thread;
    if (!t || t.owner === this.pid) return false;
    return t.friend === this.pid || (t.friend < 0 && s.c.members.length === 2);
  }

  /**
   * Remember what a line tells the player: what the speaker loves and what they're like; in a group, how
   * the others react to them (their popularity); and if they said it to someone else, how those two get
   * on and how that person is treated.
   */
  private hear(p: Play, groupSize: number) {
    if (p.actor === this.pid) return;
    const w = this.w;
    this.known.personality.add(p.actor);
    if (groupSize >= 3) this.known.popularity.set(p.actor, { stars: w.standing[p.actor], day: w.day });
    if (p.target >= 0 && p.target !== this.pid) {
      noteTie(this.known, p.actor, p.target, { bond: bond(w, p.actor, p.target), day: w.day, how: 'saw' });
      this.known.popularity.set(p.target, { stars: w.standing[p.target], day: w.day });
    }
    if (p.card === 'story') hearStories(w, this.known, this.pid);
    const loves = p.card === 'talk' && p.interest ? p.interest : p.card === 'opinion' && (p.stance ?? 0) > 0 && p.topic !== undefined ? OPINION_TOPICS[p.topic] : null;
    if (!loves) return;
    const set = this.heard.get(p.actor) ?? new Set<string>();
    set.add(loves);
    this.heard.set(p.actor, set);
  }

  /** What the player has heard `id` say they love. */
  heardFrom(id: number): string[] {
    return [...(this.heard.get(id) ?? [])];
  }

  /** What the person with the floor is doing. */
  private listening(s: Session, holder: number): string {
    const t = s.c.thread;
    const who = this.name(holder);
    if (t && t.owner === holder) return `${who} is telling ${t.friend === this.pid ? 'you' : t.friend >= 0 ? this.name(t.friend) : 'everyone'} something.`;
    if (t && t.friend === holder) return `${who} is listening to ${this.name(t.owner)}.`;
    return `${who} is answering.`;
  }

  /** Why a thread went the way it did, for the player: what to notice next time. */
  private lesson(t: ThreadMove): string {
    if (t.owner === this.pid) return t.turn === 6 ? `${this.name(t.friend)} really listened. Sharing like that is how friends are made.` : '';
    const owner = this.name(t.owner);
    if (t.turn === 6) return `You followed ${owner} all the way. Listening like that is how friends are made.`;
    if (t.move === 'wrap') return `A kind way to end it. Asking about what ${owner} said would have gone deeper.`;
    if (t.move === 'tooSoon') return `${owner} wasn’t ready to tell you that much yet. You need to be closer first (more ♥).`;
    if (t.move === 'on') return '';
    const why: Record<MissKind, string> = {
      aboutMe: `That made it about you, while ${owner} was still telling their story.`,
      fix: 'Jumping to advice can sound like you’re not really listening. Asking more comes first.',
      brushOff: `That brushed it off, and it mattered to ${owner}.`,
      pry: `That pushed for more than ${owner} wanted to share.`,
      tease: 'Teasing right after someone tells you something stings.',
      changeSubject: `That changed the subject while ${owner} was in the middle of something.`,
    };
    return why[threadMissKind(t)];
  }

  private snapshot(ids: number[]): Map<number, [number, number]> {
    return new Map(ids.filter((id) => id !== this.pid).map((id) => [id, [bond(this.w, this.pid, id), respect(this.w, id, this.pid)]]));
  }

  private diff(before: Map<number, [number, number]>): Change[] {
    const out: Change[] = [];
    for (const [id, [b, r]] of before) {
      const nb = bond(this.w, this.pid, id) - b;
      const nr = respect(this.w, id, this.pid) - r;
      if (nb || nr) out.push({ id, bond: nb, respect: nr });
    }
    return out;
  }

  // ---------------------------------------------------------------- the week

  private async recap() {
    const w = this.w;
    const friends = friendsOf(w, this.pid);
    const standing = w.standing[this.pid];
    const friendly = w.people.filter((p) => p.id !== this.pid && bond(w, this.pid, p.id) >= LEVEL.friendly && bond(w, this.pid, p.id) < LEVEL.friends).map((p) => p.id);
    const tips: string[] = [];
    const stuck = friendly.filter((f) => bond(w, this.pid, f) >= CASUAL_CAP);
    if (stuck.length)
      tips.push(`${stuck.slice(0, 3).map(this.name).join(', ')} ${stuck.length === 1 ? 'is' : 'are'} at ♥7, one short of Friends. That last step takes time one-on-one: invite them to hang out, then listen when they tell you something.`);
    else if (!friends.length && friendly.length) tips.push('You’re Friendly with people. To get closer, follow someone when they tell you something, and go deeper.');
    if (this.week.misses > this.week.threads) tips.push('Some of what you said broke the flow. When someone tells you something, notice it and ask about that.');
    if (this.week.met === 0) tips.push('You didn’t meet anyone new. Try a different group or table.');
    await this.seat.recap({
      week: Math.floor(w.day / 7),
      friends,
      close: friends.filter((f) => bond(w, this.pid, f) >= LEVEL.close),
      friendly,
      standing,
      was: { ...this.startOfWeek },
      met: this.week.met,
      threads: this.week.threads,
      tips,
    });
    this.week = { threads: 0, met: 0, misses: 0, wraps: 0 };
    this.startOfWeek = { friends: friends.length, standing };
  }

  /** Up to `n` groups to offer: ones with people you know first, then a mix of sizes. */
  /**
   * Up to `n` groups to offer: ones that will make room for the player first (`shutOut`), then ones with
   * people they know, then smaller ones.
   */
  private pickable(groups: number[][], n: number): number[][] {
    const w = this.w;
    const known = (g: number[]) => g.filter((id) => w.met[this.pid * w.n + id]).length;
    const shut = (g: number[]) => (shutOut(w, g, this.pid) ? 1 : 0);
    return [...groups].sort((a, b) => shut(a) - shut(b) || known(b) - known(a) || a.length - b.length).slice(0, n);
  }
}

/** The other half of a big table talks too (without the player). */
function runOthers(w: World, members: number[], listening: number[], moments: number) {
  const s = openConvo(w, members, listening, moments);
  while (!convoOver(s)) takeMoment(w, s, intentsFor(w, s));
}
