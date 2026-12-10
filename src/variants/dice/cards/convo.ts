/**
 * Conversations (spec §5): a series of moments. In each moment everyone chooses to stay quiet, say
 * something, or jump in; whoever wants to speak most does, and plays one card.
 */
import type { Ability, Interest } from '../../../sim/content';
import { CALLS_FOR_ANSWER, CARDS, questionAbout, collection, costOf, freshStory, hearing, modTotal, outcomesFor, saidAlready, type Ctx, type Outcome } from './cards';
import { phrase } from './lines';
import { choose, type Intent } from './policy';
import { advanceThread, opensUp, threadMissKind, threadMove, threadStart, threadWaitsFor, type ThreadMove } from './threads';
import { FAVOR_DAYS, LEVEL } from './rules';
import type { Convo, Play, Story, World } from './types';
import { applyEffects, bond, count, noEffects, together, type Effects } from './world';

export interface ConvoOptions {
  private?: boolean;
  teacher?: boolean;
  playerRollsOnly?: boolean;
}

/** A conversation in progress, one moment at a time (the player's conversations are run this way). */
export interface Session {
  c: Convo;
  /** Everyone's cards, worked out once when the conversation starts. */
  owned: Map<number, Set<string>>;
  moment: number;
  moments: number;
  ended: boolean;
}

/** What happened in one moment. */
export type Moment = { kind: 'silence' } | { kind: 'play'; speaker: number; play: Play; intents: ReadonlyMap<number, Intent> };

/** Start a conversation between `members`, with `onlookers` watching. */
export function openConvo(w: World, members: number[], onlookers: number[], moments: number, opts: ConvoOptions = {}): Session {
  const c: Convo = { members: [...members], onlookers, private: !!opts.private, teacher: !!opts.teacher, playerRollsOnly: opts.playerRollsOnly, plays: [], said: [] };
  const s: Session = { c, owned: new Map(), moment: 0, moments, ended: c.members.length < 2 };
  if (s.ended) return s;
  together(w, c.members);
  s.owned = new Map(c.members.map((id) => [id, collection(w, id)]));
  return s;
}

/** Whether the conversation is over. The bell doesn't cut off an answer, or walk away from what someone just told you. */
export function convoOver(s: Session): boolean {
  const c = s.c;
  const midThread = !!c.thread && (c.thread.next % 2 === 0 || c.thread.next >= 3);
  return s.ended || c.members.length < 2 || (s.moment >= s.moments && !midThread);
}

/** What everyone but the player wants to do this moment. */
export function intentsFor(w: World, s: Session): Map<number, Intent> {
  const last = s.c.plays[s.c.plays.length - 1] ?? null;
  const intents = new Map<number, Intent>();
  for (const id of s.c.members) if (id !== w.playerId) intents.set(id, choose({ w, c: s.c, me: id, last }, s.owned.get(id)!));
  return intents;
}

/** Play one moment, given what everyone wants (the player's intent included, if they're here). */
export function takeMoment(w: World, s: Session, intents: ReadonlyMap<number, Intent>): Moment {
  const c = s.c;
  s.moment++;
  const urgency = (id: number) => intents.get(id)?.urgency ?? 0;
  const wanting = c.members.filter((id) => urgency(id) > 0);
  if (!wanting.length) {
    // An awkward silence: everyone −1⚡, and it may end there.
    applyEffects(w, { bond: [], respect: [], energy: c.members.map((id) => ({ id, d: -1 })) }, -1, c.members);
    count(w, 'silences');
    if (w.rng.chance(0.5)) s.ended = true;
    return { kind: 'silence' };
  }
  const speaker = nextSpeaker(w, c, wanting, intents);
  const intent = intents.get(speaker)!;
  const fx = noEffects();
  // Talking over someone who also wanted to speak annoys them: −1 Bond with Acquaintances (1–3).
  // Annoying isn't dislike — it can't take a Bond below 0 — and people who like you let it slide.
  if (intent.urgency === 2)
    for (const o of wanting) {
      const b = bond(w, speaker, o);
      if (o !== speaker && b >= LEVEL.acquaintances && b < LEVEL.friendly) fx.bond.push({ a: speaker, b: o, d: -1 });
    }
  if (intent.urgency === 2) fx.energy.push({ id: speaker, d: -1 });
  applyEffects(w, fx, speaker, c.members);
  play(w, c, speaker, intent.key, intent.target);
  return { kind: 'play', speaker, play: c.plays[c.plays.length - 1], intents };
}

/** Run a whole conversation between `members`, with `onlookers` watching (nobody here is the player). */
export function runConvo(w: World, members: number[], onlookers: number[], moments: number, opts: ConvoOptions = {}): Convo {
  const s = openConvo(w, members, onlookers, moments, opts);
  while (!convoOver(s)) takeMoment(w, s, intentsFor(w, s));
  return s.c;
}

/**
 * Who speaks, in order:
 * 1. standing up to a put-down;
 * 2. whoever a thread is waiting on or was just spoken to, then anyone responding to what was just said;
 * 3. not the person who just spoke: nobody goes twice in a row while someone else wants to;
 * 4. the player, when they want to say something; jumping in beats saying something; then most Bond
 *    with the table; then Standing.
 */
export function nextSpeaker(w: World, c: Convo, wanting: number[], intents: ReadonlyMap<number, Intent>): number {
  const turn = (id: number) => turnRank(w, c, id, intents.get(id)?.key);
  const table = (id: number) => c.members.reduce((t, o) => (o === id ? t : t + bond(w, id, o)), 0);
  const urgency = (id: number) => intents.get(id)?.urgency ?? 0;
  return wanting.reduce((a, b) => {
    if (turn(a) !== turn(b)) return turn(a) > turn(b) ? a : b;
    // Whatever the player chooses to say gets said, if it's their turn as much as anyone's: a new kid,
    // who knows nobody, would otherwise hardly get a word in.
    if (a === w.playerId || b === w.playerId) return w.playerId;
    if (urgency(a) !== urgency(b)) return urgency(a) > urgency(b) ? a : b;
    if (table(a) !== table(b)) return table(a) > table(b) ? a : b;
    if (w.standing[a] !== w.standing[b]) return w.standing[a] > w.standing[b] ? a : b;
    return w.rng.chance(0.5) ? a : b;
  });
}

/** How strongly it's `id`'s turn to say `key` (rules 1–3 above): 2 or more means nobody of lower rank can cut in. */
export function turnRank(w: World, c: Convo, id: number, key: string | undefined): number {
  const last = c.plays.at(-1);
  if (!last) return 0;
  if (last.card === 'putdown' && key === 'standup') return 3;
  if (key?.startsWith('respond') && threadWaitsFor(w, c, id)) return 2;
  if (id === last.actor) return -1;
  if (id === last.target && CALLS_FOR_ANSWER.has(last.card)) return 2;
  return key === 'respond' ? 1 : 0;
}

/**
 * What playing `key` at `target` says, before anything happens: the card, and what it's about or answers.
 * The screen uses it to show the words of a card before it's played.
 */
export function playOf(w: World, c: Convo, me: number, key: string, target: number, inThread: ThreadMove | undefined): Play {
  const [base, ...rest] = key.split(':');
  const arg = rest.join(':');
  const last = c.plays.at(-1);
  const p: Play = { card: base, key, actor: me, target };
  if (base === 'opinion') [p.topic, p.stance] = arg.split(':').map(Number);
  if (inThread) {
    p.thread = inThread;
    if (inThread.turn === 0) p.answers = 'ask'; // answering the question that started it
  } else if (base === 'respond' && last) {
    p.answers = last.card;
    p.personal = last.card === 'openup';
    // Going along with an opinion is saying it: if it isn't what you think, you can be caught out.
    if (last.card === 'opinion') [p.topic, p.stance] = [last.topic, last.stance];
  }
  // A card's key names its interest or ability (cards.ts builds them from the person's own), so these hold.
  if (base === 'talk') p.interest = arg as Interest;
  if (base === 'brag' || base === 'help') p.ability = arg as Ability;
  if (base === 'story') p.storyId = Number(arg);
  if (base === 'rumor') p.target = Number(arg);
  // Bringing up a hobby, asking, or opening up may start a thread: then the words are its first line.
  // A question about their shirt or something they love is that question; any other may start a thread.
  if (base === 'ask' && target >= 0) p.about = questionAbout({ w, c, me, last: c.plays.at(-1) ?? null }, target) ?? undefined;
  if (!p.about) p.thread ??= threadStart(w, c, p);
  return p;
}

/** Play one card: pay for it, use up a copy, and apply what it does. */
export function play(w: World, c: Convo, me: number, key: string, target: number) {
  const [base, ...rest] = key.split(':');
  const arg = rest.join(':');
  const def = CARDS[base];
  const last = c.plays[c.plays.length - 1] ?? null;
  const ctx: Ctx = { w, c, me, last };
  const person = w.people[me];
  person.energy -= costOf(ctx, key, target);
  const inThread = base === 'respond' ? threadMove(w, c, me, arg) : undefined;
  person.used.set(key, (person.used.get(key) ?? 0) + 1);
  if (base === 'openup') person.openUpsThisWeek++;
  count(w, `card:${base}`);
  const p = playOf(w, c, me, key, target, inThread);
  if (base === 'rumor') {
    // The rumor is about someone who isn't here: tellStory does all its effects.
    record(w, c, { ...p, target: Number(arg) });
    afterPlay(w, c, { ...p, target: Number(arg) });
    return;
  }
  if (base === 'story') {
    record(w, c, p);
    afterPlay(w, c, p);
    return;
  }
  const outcomes = outcomesFor(ctx, key, target);
  // A card that rolls: two dice plus its modifiers against its need. Anything else draws its outcome.
  const check = saidAlready(ctx, key, target) ? null : (def.check?.(ctx, target, arg) ?? null);
  let outcome: Outcome;
  if (check && c.playerRollsOnly && me !== w.playerId) outcome = outcomes[0];
  else if (check) {
    const dice: [number, number] = [1 + w.rng.int(6), 1 + w.rng.int(6)];
    const landed = dice[0] + dice[1] + modTotal(check) >= check.need;
    p.roll = { dice, check, landed };
    outcome = landed ? outcomes[0] : outcomes[1];
  } else {
    let r = w.rng.next();
    outcome = outcomes.find((o) => (r -= o.p) <= 0) ?? outcomes[outcomes.length - 1];
  }
  p.success = outcome.success;
  // Asking more that falls flat was too soon: they back off.
  if (p.thread && p.thread.move === 'on' && outcome.success === false) p.thread = { ...p.thread, move: 'tooSoon' };
  // The words are fixed now, as things stand when it's said: they don't change as feelings do.
  record(w, c, p);
  const m = p.thread;
  // Closeness needs privacy: deep cards only count as deep in an intimate setting.
  if (!intimate(w, c)) for (const e of outcome.fx.bond) e.deep = false;
  else if (base === 'openup' && target >= 0 && bond(w, me, target) >= LEVEL.friendly) w.openedUp[me * w.n + target] = 1;
  // A thread's last two disclosures are each person opening up to the other, out of their week's allowance.
  if (m && inThread && (m.turn === 4 || m.turn === 5) && intimate(w, c) && opensUp(w, m)) {
    w.openedUp[me * w.n + (m.turn === 4 ? m.friend : m.owner)] = 1;
    if (m.turn === 5 || m.thread.entry.card !== 'openup') person.openUpsThisWeek++;
  }
  // Going out with someone counts as both of you opening up.
  if (base === 'askout' && outcome.success) w.openedUp[me * w.n + target] = w.openedUp[target * w.n + me] = 1;
  applyEffects(w, outcome.fx, me, c.members);
  afterPlay(w, c, p);
}

/** Add a play to the conversation, with its words as they're said at this moment. */
function record(w: World, c: Convo, p: Play) {
  c.said.push(phrase(w, c, c.plays, c.said, p));
  c.plays.push(p);
}

/**
 * Whether a conversation is intimate enough for deep cards to count as deep: private (a hangout, a
 * call), just two people (even whispering with others nearby), or a table where everyone is already
 * Friends with everyone.
 */
export function intimate(w: World, c: Convo): boolean {
  if (c.private || c.members.length === 2) return true;
  return c.members.every((a) => c.members.every((b) => a === b || bond(w, a, b) >= LEVEL.friends));
}

/** Things that follow from a card beyond its Bond, Respect and Energy effects. */
function afterPlay(w: World, c: Convo, p: Play) {
  const n = w.n;
  const me = p.actor;
  advanceThread(w, c, p);
  const def = CARDS[p.card];
  const listeners = c.members.filter((m) => m !== me);
  // A response that breaks the flow isn't a warm one.
  if (def.warm && p.target >= 0 && (!p.thread || p.thread.move === 'on' || p.thread.move === 'wrap')) w.week.warm[me * n + p.target] = Math.min(255, w.week.warm[me * n + p.target] + 1);
  // Learning what people love: they talked about it, said they love it, or answered your question.
  if (p.card === 'talk' || (p.card === 'opinion' && (p.stance ?? 0) > 0)) for (const l of listeners) w.knows[l * n + me] = 1;
  if (p.answers === 'ask' && p.target >= 0) w.knows[p.target * n + me] = 1;
  // Pushing for more breaks the flow, but you find out what they love.
  const t = p.thread;
  if (t && typeof t.move === 'number' && threadMissKind(t) === 'pry') w.knows[me * n + t.owner] = 1;
  // Saying the opposite of what you told someone before: they catch you being two-faced.
  if (p.topic !== undefined && p.stance !== undefined) {
    const topics = w.people[0].opinions.length;
    const fx = noEffects();
    for (const l of listeners) {
      const key = (l * n + me) * topics + p.topic;
      const before = w.claims.get(key);
      if (before !== undefined && before * p.stance < 0) {
        fx.bond.push({ a: me, b: l, d: -2 });
        count(w, 'twoFacedCaught');
      }
      w.claims.set(key, p.stance);
    }
    applyEffects(w, fx, -1, c.members);
  }
  if (p.card === 'help' && p.target >= 0) w.people[me].favors.set(p.target, w.day + FAVOR_DAYS);
  if (p.card === 'story' && p.storyId !== undefined) tellStory(w, c, me, p.storyId);
  if (p.card === 'rumor') {
    const s = newStory(w, 'rumor', p.target, -1, false, true);
    s.madeUpBy = me;
    w.people[me].lastRumor = w.day;
    w.people[me].stories.add(s.id);
    tellStory(w, c, me, s.id);
    count(w, 'rumors');
  }
  if (p.card === 'invite' && p.success) w.hangouts.push([me, p.target]);
  if (p.card === 'askout' && p.success) {
    w.people[me].partner = p.target;
    w.people[p.target].partner = me;
    w.romances.push({ a: me, b: p.target, start: w.day, end: -1 });
    spread(w, c, newStory(w, 'couple', me, p.target, true, false));
    count(w, 'couples');
  }
  if (p.card === 'askout' && !p.success) {
    // Being turned down is a story — embarrassing for the one who asked.
    const s = newStory(w, 'turneddown', me, p.target, true, false);
    s.embarrassing = true;
    spread(w, c, s);
    count(w, 'askoutRefused');
  }
  if (p.card === 'breakup') endCouple(w, me, c);
  if (p.card === 'putdown') {
    spread(w, c, newStory(w, 'putdown', me, p.target, true, true));
    w.putdowns.push({ day: w.day, bully: me, target: p.target, bullyStanding: w.standing[me], intervened: false, stopped: false });
    // A teacher in the room: 1 in 3, it's reported, and the bully's mean cards cost more for a week.
    if (c.teacher && w.rng.chance(1 / 3)) {
      w.people[me].meanCostUntil = w.day + 7;
      count(w, 'reported');
    }
  }
  if (p.card === 'standup') {
    count(w, 'standUps');
    if (p.success) count(w, 'standUpsWorked');
    // For the report: someone other than the victim stepping in on a put-down they saw today.
    const saw = [...w.putdowns].reverse().find((d) => d.day === w.day && d.bully === p.target && c.members.includes(d.target));
    if (saw && saw.target !== me) {
      saw.intervened = true;
      saw.stopped ||= !!p.success;
    }
  }
  if (p.target >= 0 && w.people[me].partner === p.target) w.week.coupleTime.set(me, (w.week.coupleTime.get(me) ?? 0) + 1);
}

export function endCouple(w: World, breaker: number, c: Convo | null) {
  const partner = w.people[breaker].partner;
  if (partner < 0) return;
  w.people[breaker].partner = -1;
  w.people[partner].partner = -1;
  const r = w.romances.find((x) => x.end < 0 && ((x.a === breaker && x.b === partner) || (x.a === partner && x.b === breaker)));
  if (r) r.end = w.day;
  const s = newStory(w, 'breakup', breaker, partner, true, false);
  if (c) spread(w, c, s);
  else for (const id of [breaker, partner]) w.people[id].stories.add(s.id);
  count(w, 'breakups');
}

export function newStory(w: World, kind: Story['kind'], actor: number, target: number, isTrue: boolean, mean: boolean): Story {
  const s: Story = { id: w.stories.length, kind, actor, target, day: w.day, true: isTrue, mean };
  w.stories.push(s);
  return s;
}

/** Everyone present (and watching) gets a copy of a story about something that just happened. */
function spread(w: World, c: Convo, s: Story) {
  for (const id of c.members.concat(c.onlookers)) w.people[id].stories.add(s.id);
}

/**
 * Telling a story (§8 rule 7): every listener who hadn't heard it gets their own copy and takes it as
 * `hearing` says — believing it, siding with their friend, or knowing it's a lie. Someone who knows a
 * story is a lie also learns a true story: that the teller spread a lie about their friend.
 */
function tellStory(w: World, c: Convo, teller: number, storyId: number) {
  const s = freshStory(w, storyId);
  if (!s) return;
  const lies: number[] = [];
  for (const l of c.members.concat(c.onlookers)) {
    if (l === teller || w.people[l].stories.has(s.id)) continue;
    w.people[l].stories.add(s.id);
    const { verdict, fx } = hearing(w, s, teller, l);
    applyEffects(w, fx, -1, []);
    count(w, `heard:${verdict}`);
    if (verdict === 'false') lies.push(l);
  }
  if (lies.length) {
    s.foundOut = true;
    const lied = newStory(w, 'lied', teller, s.actor, true, true);
    for (const l of lies) w.people[l].stories.add(lied.id);
    count(w, 'liesFoundOut');
  }
  w.people[teller].gossipThisWeek++;
  count(w, 'storiesTold');
}
