/**
 * The cards: what each one costs, who it can be aimed at, and exactly what it does (see
 * docs/design/card-rules-spec.md §6). A card's outcomes are pure — they list changes without making
 * them — so the other students' policy can weigh a card before playing it. `convo.ts` plays them.
 *
 * Card keys: a name, sometimes with an argument after a colon — `opinion:3:1` (love topic 3),
 * `talk:anime`, `brag:humor`, `help:academics`, `story:12`.
 */
import { ABILITIES, type Ability, type Interest } from '../../../sim/content';
import { ASK_OUT_BOND, BULLYING, LEVEL, MISS_UPSIDE, OPEN_UPS_PER_WEEK, STORY_DAYS, STORIES_KEPT, STRANGER_OTHER_GENDER_COST, TELLS_PER_DAY, THREAD } from './rules';
import { opensUp, threadMove, type ThreadMove } from './threads';
import type { Check, Convo, Depends, Person, Play, Story, World } from './types';
import { SHOWS, bond, closeFriendsOf, drawnTo, isFriend, noEffects, type Effects } from './world';

export type CardKind = 'starter' | 'response' | 'deep' | 'move' | 'attack' | 'pushback';

/** Everything a card needs to know to decide what it can do. */
export interface Ctx {
  w: World;
  c: Convo;
  me: number;
  /** The card played just before (by anyone), if any. */
  last: Play | null;
}

export interface Outcome {
  p: number;
  fx: Effects;
  success?: boolean;
}

export interface CardDef {
  name: string;
  /**
   * For a card that can land or fall flat: the modifiers that decide it, here, now (null when it always
   * works). Its outcomes are then [landed, fell flat], and exactly one of them happens.
   */
  check?(ctx: Ctx, target: number, arg: string): Check | null;
  kind: CardKind;
  /** The printed cost in ⚡, before trait and situation changes (see costOf). */
  cost: number;
  /** Said to one person, or to the whole table. */
  aim: 'one' | 'table';
  /** Mean cards cost 1 more for a week after a teacher reports you (§8 rule 10). */
  mean?: boolean;
  /** Warm cards count toward trying too hard (§8 rule 13). */
  warm?: boolean;
  /** Who it can be aimed at right now ([-1] for the table); empty if it can't be played. */
  targets(ctx: Ctx, arg: string): number[];
  /** The possible results and their chances. Pure. */
  outcomes(ctx: Ctx, target: number, arg: string): Outcome[];
}

/** Cards said to someone who should answer them. */
export const CALLS_FOR_ANSWER: ReadonlySet<string> = new Set(['ask', 'compliment', 'help', 'openup', 'tease']);

/** What's being talked about: the last thing said that wasn't just a response. */
export function subjectOf(plays: readonly Play[]): Play | undefined {
  for (let i = plays.length - 1; i >= 0; i--) if (plays[i].card !== 'respond') return plays[i];
  return undefined;
}

// ---------------------------------------------------------------- helpers

/** What a modifier depends on, if it's something the player may not know. */
type Dep = { on: Depends['on']; of: number; ifWhy: string };

/**
 * Whether a card lands: each thing that helps or hurts ([applies, why, how much, what it depends on]).
 * It lands if they add up to 0 or more. Nothing is random: what's unpredictable is what you don't know
 * yet about the people you're talking to.
 */
function checkOf(mods: [boolean, string, number, Dep?][]): Check {
  const depends = mods.filter(([, , , dep]) => dep).map(([applies, why, d, dep]) => ({ ...dep!, why, d, applies }));
  return { mods: mods.filter(([on]) => on).map(([, why, d]) => ({ why, d })), ...(depends.length ? { depends } : {}) };
}

/** Whether a check lands: everything that helps and hurts adds up to 0 or more. */
export function lands(check: Check): boolean {
  return check.mods.reduce((t, m) => t + m.d, 0) >= 0;
}

/** A card that lands or falls flat, depending on its check. Both results are listed (one certain), so a card can say what each would do. */
function settled(check: Check, landed: Effects, flat: Effects): Outcome[] {
  const sure = lands(check);
  return [
    { p: sure ? 1 : 0, fx: landed, success: true },
    { p: sure ? 0 : 1, fx: flat, success: false },
  ];
}

/** Complimenting someone far above you, when you're not warm enough for it to read as genuine. */
function suckingUp(ctx: Ctx, t: number): boolean {
  return ctx.w.standing[t] >= ctx.w.standing[ctx.me] + 2 && P(ctx).personality.A !== 1;
}

const others = (ctx: Ctx) => ctx.c.members.filter((m) => m !== ctx.me);
const audience = (ctx: Ctx, pub = false) => (pub ? others(ctx).concat(ctx.c.onlookers) : others(ctx));
const P = (ctx: Ctx, id = ctx.me): Person => ctx.w.people[id];
const sure = (fx: Effects): Outcome[] => [{ p: 1, fx }];

/** Who said the last line, if it was someone else (the person a response answers). */
function answering(ctx: Ctx, kinds: string[], toMe = false): number[] {
  const l = ctx.last;
  if (!l || l.actor === ctx.me || !ctx.c.members.includes(l.actor)) return [];
  if (!kinds.includes(l.card.split(':')[0])) return [];
  if (toMe && l.target !== ctx.me) return [];
  return [l.actor];
}

/** The effects of saying what you think about a topic to the table: agreers warm, disagreers cool. */
function opinionFx(ctx: Ctx, topic: number, stance: number, except = -1): Effects {
  const fx = noEffects();
  for (const l of others(ctx)) {
    if (l === except) continue;
    const op = ctx.w.people[l].opinions[topic];
    if (op * stance > 0) fx.bond.push({ a: ctx.me, b: l, d: 1 });
    else if (op * stance < 0) fx.bond.push({ a: ctx.me, b: l, d: -1 });
  }
  return fx;
}

function admirers(ctx: Ctx, q: string): number[] {
  return others(ctx).filter((l) => ctx.w.people[l].personality.admires.includes(q as never));
}

/** Friends of a bully back them, unless the victim is their friend too: then they favor the victim. */
export function backsBully(w: World, who: number, bully: number, victim: number): boolean {
  return isFriend(w, who, bully) && !(victim >= 0 && isFriend(w, who, victim));
}

/**
 * How a listener takes a story they hadn't heard (spec §8 rule 7). The teller gets Bond +1 for the news, and:
 * - **A true story of meanness:** they like and respect whoever was mean 1 less, unless they back them
 *   (that person's Friend, and not the victim's).
 * - **A rumor, or something embarrassing:** they respect the person it's about 1 less.
 * Two ways it goes wrong for the teller:
 * - **They know it's false** (a rumor about them, or someone they're Friendly with): Bond −2.
 * - **Loyalty:** they're closer to the person it's about than to the teller (for meanness: and back
 *   them): Bond −1, and the story does nothing.
 * After three stories in a week, your stories stop hurting whoever they're about.
 */
export function hearing(w: World, s: Story, teller: number, listener: number): { verdict: 'false' | 'loyal' | 'believed'; fx: Effects } {
  const fx = noEffects();
  const about = s.actor;
  // A rumor is recognized as false by the person it's about and anyone Friendly or closer with them.
  if (!s.true && (listener === about || bond(w, listener, about) >= LEVEL.friendly)) {
    fx.bond.push({ a: teller, b: listener, d: -2 });
    return { verdict: 'false', fx };
  }
  const meanness = s.true && s.mean;
  const bad = s.mean || !!s.embarrassing;
  const backs = backsBully(w, listener, about, s.target);
  const closer = bond(w, listener, about) > bond(w, listener, teller);
  if (bad && listener !== about && closer && (backs || !meanness)) {
    fx.bond.push({ a: teller, b: listener, d: -1 });
    return { verdict: 'loyal', fx };
  }
  fx.bond.push({ a: teller, b: listener, d: 1 });
  if (bad && listener !== about && w.people[teller].gossipThisWeek < 3) {
    if (!meanness) fx.respect.push({ from: listener, to: about, d: -1 });
    else if (!backs) {
      fx.bond.push({ a: about, b: listener, d: BULLYING.gossipBond, hearsay: true });
      fx.respect.push({ from: listener, to: about, d: BULLYING.gossipRespect });
    }
  }
  // Learning a rumor was a lie undoes the damage: the person it was about regains your Respect.
  if (s.kind === 'lied' && s.target >= 0 && listener !== s.target) fx.respect.push({ from: listener, to: s.target, d: 1 });
  return { verdict: 'believed', fx };
}

/** Everything that happens when `ctx.me` tells a story to everyone who hasn't heard it. Pure. */
function tellingFx(ctx: Ctx, s: Story): Effects {
  const all = noEffects();
  for (const l of audience(ctx, true)) {
    if (s.id >= 0 && ctx.w.people[l].stories.has(s.id)) continue;
    const { fx } = hearing(ctx.w, s, ctx.me, l);
    all.bond.push(...fx.bond);
    all.respect.push(...fx.respect);
  }
  return all;
}

export function freshStory(w: World, id: number) {
  const s = w.stories[id];
  return s && w.day - s.day <= STORY_DAYS ? s : null;
}

// ---------------------------------------------------------------- the cards

export const CARDS: Record<string, CardDef> = {
  // Starters ---------------------------------------------------------------------------------------
  ask: {
    name: 'Get to know them',
    kind: 'starter',
    cost: 1,
    aim: 'one',
    warm: true,
    targets: (ctx) => others(ctx),
    // Lands better asked about their shirt's prompt or something they love, on someone like you, and
    // for curious people.
    check: (ctx, t) =>
      checkOf([
        [true, 'people like being asked about themselves', 1],
        [questionAbout(ctx, t) === 'shirt', 'you’re asking about their shirt', 1],
        [questionAbout(ctx, t) === 'love', 'you’re asking about something they love', 1],
        [P(ctx).personality.O === 1, 'you’re curious', 1],
        [P(ctx, t).look === P(ctx).look, 'you dress alike', 1],
        [bond(ctx.w, ctx.me, t) <= LEVEL.cool, 'they don’t like you', -3],
        [P(ctx, t).personality.A === -1, 'they’re edgy: they brush questions off', -2, { on: 'personality', of: t, ifWhy: 'if they’re edgy, they brush questions off' }],
        [
          P(ctx, t).personality.E === -1 && ctx.c.members.length >= 3,
          'they’re shy: they clam up in a group',
          -2,
          { on: 'personality', of: t, ifWhy: 'if they’re shy, they clam up in a group' },
        ],
      ]),
    outcomes: (ctx, t) => {
      const landed = noEffects();
      landed.bond.push({ a: ctx.me, b: t, d: 2 });
      return settled(CARDS.ask.check!(ctx, t, '')!, landed, noEffects());
    },
  },
  opinion: {
    name: 'Say what you think',
    kind: 'starter',
    cost: 1,
    aim: 'table',
    targets: () => [-1],
    outcomes: (ctx, _t, arg) => {
      const [topic, stance] = arg.split(':').map(Number);
      return sure(opinionFx(ctx, topic, stance));
    },
  },
  talk: {
    name: 'Talk about a hobby',
    kind: 'starter',
    cost: 1,
    aim: 'table',
    targets: () => [-1],
    outcomes: (ctx, _t, arg) => {
      const fx = noEffects();
      // Fellow fans warm to you, and more if you're really into it.
      const level = P(ctx).interests.get(arg as Interest) ?? 1;
      for (const l of others(ctx))
        if (ctx.w.people[l].interests.has(arg as Interest)) {
          fx.bond.push({ a: ctx.me, b: l, d: level });
          fx.respect.push({ from: l, to: ctx.me, d: 1 });
        }
      return sure(fx);
    },
  },
  compliment: {
    name: 'Compliment',
    kind: 'starter',
    cost: 1,
    aim: 'one',
    warm: true,
    targets: (ctx) => others(ctx),
    // Warm people mean it, and it's easier from someone they like. Complimenting someone far above you
    // looks like sucking up, unless you're warm.
    check: (ctx, t) =>
      checkOf([
        [true, 'people like a compliment', 1],
        [P(ctx).personality.A === 1, 'you’re warm', 1],
        [bond(ctx.w, ctx.me, t) >= LEVEL.friendly, 'they like you', 1],
        [P(ctx, t).personality.A === 1, 'they’re warm: they love a compliment', 1, { on: 'personality', of: t, ifWhy: 'if they’re warm, they love a compliment' }],
        [P(ctx, t).personality.A === -1, 'they’re edgy: they roll their eyes', -2, { on: 'personality', of: t, ifWhy: 'if they’re edgy, they roll their eyes' }],
        [
          suckingUp(ctx, t),
          `they’re far more popular (⭐${ctx.w.standing[t]} vs your ⭐${ctx.w.standing[ctx.me]}): it looks like sucking up`,
          -3,
          { on: 'popularity', of: t, ifWhy: 'if they’re far more popular than you, it looks like sucking up' },
        ],
      ]),
    outcomes: (ctx, t) => {
      const landed = noEffects();
      landed.bond.push({ a: ctx.me, b: t, d: 2 });
      // When sucking up falls flat, everyone sees it.
      const flat = noEffects();
      if (suckingUp(ctx, t)) for (const l of others(ctx)) flat.respect.push({ from: l, to: ctx.me, d: -1 });
      return settled(CARDS.compliment.check!(ctx, t, '')!, landed, flat);
    },
  },
  help: {
    name: 'Offer help',
    kind: 'starter',
    cost: 1,
    aim: 'one',
    // Only someone who could use it: at least two levels weaker at it than you.
    targets: (ctx, arg) => others(ctx).filter((t) => P(ctx, t).abilities[arg as Ability] <= P(ctx).abilities[arg as Ability] - 2),
    outcomes: (ctx, t) => {
      const fx = noEffects();
      fx.bond.push({ a: ctx.me, b: t, d: 1 });
      fx.respect.push({ from: t, to: ctx.me, d: 1 });
      return sure(fx);
    },
  },
  joke: {
    name: 'Crack a joke',
    kind: 'starter',
    cost: 2,
    aim: 'table',
    targets: () => [-1],
    // Funny people's jokes land, and so does anyone's with people who like them.
    check: (ctx) => {
      const os = others(ctx);
      const liked = os.length > 0 && os.reduce((t, l) => t + bond(ctx.w, ctx.me, l), 0) / os.length >= LEVEL.friendly;
      return checkOf([
        [true, 'jokes are risky with people who don’t know you', -1],
        [P(ctx).abilities.humor >= 3, 'you’re funny', 1],
        [P(ctx).abilities.humor >= 5, 'you’re really funny', 1],
        [liked, 'the table likes you', 1],
      ]);
    },
    outcomes: (ctx) => {
      const me = P(ctx);
      const os = others(ctx);
      const land = noEffects();
      for (const l of os) land.bond.push({ a: ctx.me, b: l, d: 1 });
      for (const l of admirers(ctx, 'funny')) land.respect.push({ from: l, to: ctx.me, d: 1 });
      land.energy.push({ id: ctx.me, d: 1 });
      const flop = noEffects();
      for (const l of os) flop.respect.push({ from: l, to: ctx.me, d: -1 });
      if (me.personality.N !== -1) flop.energy.push({ id: ctx.me, d: -1 });
      return settled(CARDS.joke.check!(ctx, -1, '')!, land, flop);
    },
  },
  brag: {
    name: 'Brag',
    kind: 'starter',
    cost: 2,
    aim: 'table',
    targets: () => [-1],
    outcomes: (ctx, _t, arg) => {
      const fx = noEffects();
      const fans = new Set(admirers(ctx, SHOWS[arg as Ability]));
      for (const l of others(ctx)) {
        if (fans.has(l)) fx.respect.push({ from: l, to: ctx.me, d: 1 });
        else fx.bond.push({ a: ctx.me, b: l, d: -1 });
      }
      return sure(fx);
    },
  },
  story: {
    name: 'Tell a story',
    kind: 'starter',
    cost: 1,
    aim: 'table',
    targets: (ctx, arg) => {
      const s = freshStory(ctx.w, Number(arg));
      // You don't tell a story about someone who's right there.
      if (!s || ctx.c.members.includes(s.actor)) return [];
      // Word takes time to get around: that's the week in which bullying seems to work.
      if (s.kind === 'putdown' && ctx.w.day - s.day < BULLYING.gossipAfterDays) return [];
      // ...except that you can tell what was done to you.
      if (ctx.c.members.includes(s.target) && !(s.mean && s.target === ctx.me)) return [];
      // ...or one everyone here already knows.
      return others(ctx).some((l) => !ctx.w.people[l].stories.has(s.id)) ? [-1] : [];
    },
    outcomes: (ctx, _t, arg) => sure(tellingFx(ctx, ctx.w.stories[Number(arg)])),
  },
  rumor: {
    name: 'Spread a rumor',
    kind: 'attack',
    cost: 2,
    aim: 'table',
    mean: true,
    // A made-up story about someone you can't stand, who isn't here to hear it.
    targets: (ctx, arg) => (ctx.c.members.includes(Number(arg)) ? [] : [-1]),
    // Printed: it usually gets found out — and then everyone who heard it from you turns on you.
    outcomes: (ctx, _t, arg) => {
      const now = tellingFx(ctx, { id: -1, kind: 'rumor', actor: Number(arg), target: -1, day: ctx.w.day, true: false, mean: true, madeUpBy: ctx.me });
      const later = noEffects();
      for (const l of others(ctx)) {
        later.bond.push({ a: ctx.me, b: l, d: -1 });
        later.respect.push({ from: l, to: ctx.me, d: -1 });
      }
      const caught: Effects = { bond: [...now.bond, ...later.bond], respect: [...now.respect, ...later.respect], energy: [] };
      return [
        { p: 0.15, fx: now },
        { p: 0.85, fx: caught },
      ];
    },
  },

  // Responses --------------------------------------------------------------------------------------
  respond: {
    name: 'Respond',
    kind: 'response',
    cost: 0,
    aim: 'one',
    warm: true,
    targets: (ctx, arg) => {
      // In a thread, Respond is the four lines you could say: deeper, a kind stop, or two that miss.
      if (ctx.c.thread) {
        const m = threadMove(ctx.w, ctx.c, ctx.me, arg);
        return m ? [ctx.me === m.owner ? m.friend : m.owner] : [];
      }
      if (arg) return [];
      const l = ctx.last;
      if (!l) return [];
      const base = l.card;
      // Some lines only the person they were said to can answer; some only if they landed.
      if (base === 'ask' || base === 'compliment') return answering(ctx, [base], true);
      if (base === 'joke') return l.success ? answering(ctx, [base]) : [];
      if (base === 'tease') return l.success ? answering(ctx, [base], true) : [];
      // Opening up gets three beats: they open up, someone responds, they answer back.
      if (base === 'respond') return l.personal ? answering(ctx, [base], true) : [];
      return answering(ctx, ['talk', 'opinion', 'brag', 'help', 'openup', 'story']);
    },
    // Asking more about what someone just told you rolls at the deeper steps (the first follow-up always
    // lands): it usually does, unless you're not close enough yet for that step.
    check: (ctx, _t, arg) => {
      const m = threadMove(ctx.w, ctx.c, ctx.me, arg);
      if (!m || m.move !== 'on' || m.friend !== ctx.me || (m.turn !== 3 && m.turn !== 5)) return null;
      const needs = THREAD.needsBond[m.turn];
      return checkOf([
        [true, 'they want to tell you', 1],
        [bond(ctx.w, m.owner, ctx.me) < needs, `you’re not close enough yet (♥${needs})`, -3],
        [ctx.c.private || ctx.c.members.length === 2, 'it’s just the two of you', 1],
      ]);
    },
    outcomes: (ctx, t, arg) => {
      const m = threadMove(ctx.w, ctx.c, ctx.me, arg);
      if (m) return threadOutcomes(ctx, m, CARDS.respond.check!(ctx, t, arg));
      const fx = noEffects();
      // Deep if it answers someone opening up, or carries that on.
      const deep = (ctx.last!.card === 'openup' || !!ctx.last!.personal) && bond(ctx.w, ctx.me, t) >= LEVEL.friendly;
      fx.bond.push({ a: ctx.me, b: t, d: 1 + (P(ctx).personality.E === -1 ? 1 : 0), deep });
      return sure(fx);
    },
  },

  // Deep -------------------------------------------------------------------------------------------
  openup: {
    name: 'Open up',
    kind: 'deep',
    cost: 3,
    aim: 'one',
    targets: (ctx) => others(ctx),
    outcomes: (ctx, t) => {
      const fx = noEffects();
      if (bond(ctx.w, ctx.me, t) >= LEVEL.friendly) fx.bond.push({ a: ctx.me, b: t, d: 3, deep: true });
      else {
        fx.bond.push({ a: ctx.me, b: t, d: -1 });
        if (P(ctx).personality.N !== -1) fx.energy.push({ id: ctx.me, d: -1 });
      }
      // In front of people who aren't your Friends, it's awkward.
      if (!ctx.c.private) for (const l of others(ctx)) if (l !== t && bond(ctx.w, ctx.me, l) < LEVEL.friends) fx.bond.push({ a: ctx.me, b: l, d: -1 });
      return sure(fx);
    },
  },

  // Moves ------------------------------------------------------------------------------------------
  invite: {
    name: 'Invite to hang out',
    kind: 'move',
    cost: 1,
    aim: 'one',
    targets: (ctx) => others(ctx),
    // Leaves them an out: they say yes if you're Friendly, and a no costs nothing more.
    outcomes: (ctx, t) => {
      const yes = bond(ctx.w, ctx.me, t) >= LEVEL.friendly;
      const fx = noEffects();
      if (yes && P(ctx).personality.C === -1) fx.energy.push({ id: ctx.me, d: 1 });
      return [{ p: 1, fx, success: yes }];
    },
  },
  askout: {
    name: 'Ask out',
    kind: 'move',
    cost: 3,
    aim: 'one',
    targets: (ctx) => {
      const me = P(ctx);
      if (me.partner >= 0) return [];
      return others(ctx).filter((t) => P(ctx, t).partner < 0 && drawnTo(ctx.w, ctx.me, t));
    },
    outcomes: (ctx, t) => {
      const yes = bond(ctx.w, ctx.me, t) >= ASK_OUT_BOND && P(ctx, t).romantic;
      const fx = noEffects();
      if (yes) {
        fx.bond.push({ a: ctx.me, b: t, d: 2, deep: true });
        if (ctx.w.standing[t] > ctx.w.standing[ctx.me]) for (const l of audience(ctx)) if (l !== t) fx.respect.push({ from: l, to: ctx.me, d: 1 });
      } else {
        fx.bond.push({ a: ctx.me, b: t, d: -1 });
        fx.energy.push({ id: ctx.me, d: -2 });
        if (others(ctx).length > 1) for (const l of others(ctx)) if (l !== t) fx.respect.push({ from: l, to: ctx.me, d: -1 });
      }
      return [{ p: 1, fx, success: yes }];
    },
  },
  breakup: {
    name: 'Break up',
    kind: 'move',
    cost: 2,
    aim: 'one',
    targets: (ctx) => (P(ctx).partner >= 0 && ctx.c.members.includes(P(ctx).partner) ? [P(ctx).partner] : []),
    outcomes: (ctx, t) => {
      const fx = noEffects();
      fx.bond.push({ a: ctx.me, b: t, d: -4 });
      fx.energy.push({ id: ctx.me, d: -2 }, { id: t, d: -2 });
      // Their friends take their side, wherever they are.
      for (const f of closeFriendsOf(ctx.w, t)) if (f !== ctx.me) fx.bond.push({ a: ctx.me, b: f, d: -1 });
      return sure(fx);
    },
  },

  // Attacks ----------------------------------------------------------------------------------------
  tease: {
    name: 'Tease',
    kind: 'attack',
    cost: 1,
    aim: 'one',
    targets: (ctx) => others(ctx),
    outcomes: (ctx, t) => {
      const fx = noEffects();
      if (bond(ctx.w, ctx.me, t) >= LEVEL.friendly) {
        fx.bond.push({ a: ctx.me, b: t, d: 1 });
        return [{ p: 1, fx, success: true }];
      }
      fx.bond.push({ a: ctx.me, b: t, d: -2 });
      fx.energy.push({ id: t, d: -1 });
      return [{ p: 1, fx, success: false }];
    },
  },
  putdown: {
    name: 'Put someone down',
    kind: 'attack',
    cost: 2,
    aim: 'one',
    mean: true,
    targets: (ctx) => others(ctx),
    // It lands more easily on someone lower down, and less with their friends watching.
    check: (ctx, t) =>
      checkOf([
        [true, 'a put-down usually gets a laugh, at first', 1],
        [
          ctx.w.standing[ctx.me] > ctx.w.standing[t],
          `you’re more popular than them (⭐${ctx.w.standing[ctx.me]} vs their ⭐${ctx.w.standing[t]})`,
          1,
          { on: 'popularity', of: t, ifWhy: 'if you’re more popular than them' },
        ],
        [
          ctx.w.standing[t] > ctx.w.standing[ctx.me],
          `they’re more popular than you (⭐${ctx.w.standing[t]} vs your ⭐${ctx.w.standing[ctx.me]})`,
          -2,
          { on: 'popularity', of: t, ifWhy: 'if they’re more popular than you' },
        ],
        [audience(ctx, true).some((l) => l !== t && isFriend(ctx.w, l, t)), 'their friends are here', -2, { on: 'friends', of: t, ifWhy: 'if any of their friends are here' }],
        [P(ctx, t).personality.N === -1, 'they’re laid-back: they shrug it off', -2, { on: 'personality', of: t, ifWhy: 'if they’re laid-back, they shrug it off' }],
      ]),
    // When it lands, it works at once: what it costs you comes later (standing up to you, and gossip).
    // When it falls flat, it still hurts them, and you just look mean.
    outcomes: (ctx, t) => {
      const N = P(ctx, t).personality.N;
      const landed = noEffects();
      landed.bond.push({ a: ctx.me, b: t, d: BULLYING.victimBond });
      landed.energy.push({ id: t, d: N === 1 ? -3 : N === -1 ? 0 : -2 });
      const flat = noEffects();
      flat.bond.push({ a: ctx.me, b: t, d: BULLYING.flatVictimBond });
      for (const l of audience(ctx, true)) {
        if (l === t) continue;
        // The victim's Friends may or may not stand up for them, but they give the bully no boost.
        if (isFriend(ctx.w, l, t)) continue;
        // Everyone else is impressed, for now...
        landed.respect.push({ from: l, to: ctx.me, d: BULLYING.watchersRespect });
        if (backsBully(ctx.w, l, ctx.me, t)) landed.bond.push({ a: ctx.me, b: l, d: BULLYING.friendsBond, amongFriends: true });
        // ...unless it fell flat.
        flat.respect.push({ from: l, to: ctx.me, d: BULLYING.flatRespect });
      }
      return settled(CARDS.putdown.check!(ctx, t, '')!, landed, flat);
    },
  },

  // Pushing back against meanness ------------------------------------------------------------------
  standup: {
    name: 'Stand up to them',
    kind: 'pushback',
    cost: 2,
    aim: 'one',
    // Whoever was just mean, or anyone here you know a fresh, true, mean story about.
    targets: (ctx) => {
      const mean = new Set(answering(ctx, ['putdown']));
      for (const id of P(ctx).stories) {
        const s = freshStory(ctx.w, id);
        if (s?.true && s.mean && s.actor !== ctx.me && ctx.c.members.includes(s.actor)) mean.add(s.actor);
      }
      return [...mean];
    },
    outcomes: (ctx, t) => {
      const works = noEffects();
      const fails = noEffects();
      works.bond.push({ a: ctx.me, b: t, d: BULLYING.standUpBond });
      fails.bond.push({ a: ctx.me, b: t, d: BULLYING.standUpBond });
      works.energy.push({ id: t, d: -2 });
      for (const l of audience(ctx, true)) {
        if (l === t) continue;
        works.bond.push({ a: t, b: l, d: BULLYING.shamedBond });
        works.respect.push({ from: l, to: t, d: BULLYING.shamedRespect }, { from: l, to: ctx.me, d: BULLYING.standUpRespect });
        fails.respect.push({ from: l, to: ctx.me, d: BULLYING.standUpFailRespect });
      }
      // Whoever they were just mean to is grateful either way.
      const victim = ctx.last?.card === 'putdown' && ctx.last.actor === t ? ctx.last.target : -1;
      if (victim >= 0 && victim !== ctx.me) for (const fx of [works, fails]) fx.bond.push({ a: ctx.me, b: victim, d: BULLYING.gratefulBond, deep: true });
      const p = standUpOdds(ctx, t);
      return [
        { p, fx: works, success: true },
        { p: 1 - p, fx: fails, success: false },
      ];
    },
  },

};

/**
 * What a turn of a thread does. Going on and wrapping up add Bond; each way of breaking the flow costs
 * Bond but gets you something (MISS_UPSIDE), the way it does in real life.
 */
function threadOutcomes(ctx: Ctx, m: ThreadMove, check: Check | null): Outcome[] {
  const fx = noEffects();
  const pair = { a: m.owner, b: m.friend };
  if (m.move === 'on') {
    const d = THREAD.turnBond[m.turn];
    if (d) fx.bond.push({ ...pair, d, deep: opensUp(ctx.w, m) });
    // Being asked more about what you're telling them is energizing.
    if (m.friend === ctx.me && m.turn % 2 === 1) fx.energy.push({ id: m.owner, d: THREAD.listenedEnergy });
    // Asking more falls flat as "too soon": they back off.
    if (check) {
      const flat = noEffects();
      flat.bond.push({ ...pair, d: THREAD.tooSoonBond });
      return settled(check, fx, flat);
    }
  } else if (m.move === 'wrap') fx.bond.push({ ...pair, d: THREAD.wrapBond });
  else if (m.move === 'tooSoon') fx.bond.push({ ...pair, d: THREAD.tooSoonBond });
  else if (m.turn === 1 || m.turn === 3 || m.turn === 5) {
    const kind = m.thread.choices[m.turn].misses[m.move].kind;
    const rest = audience(ctx).filter((l) => l !== m.owner);
    fx.bond.push({ ...pair, d: THREAD.missBond[m.turn] + (kind === 'tease' ? MISS_UPSIDE.jokeExtraBond : 0) });
    if (kind === 'fix') fx.respect.push({ from: m.owner, to: ctx.me, d: MISS_UPSIDE.adviceRespect });
    if (kind === 'tease') for (const l of rest) fx.respect.push({ from: l, to: ctx.me, d: MISS_UPSIDE.jokeRespect });
    if (kind === 'aboutMe') for (const l of rest) fx.bond.push({ a: ctx.me, b: l, d: MISS_UPSIDE.relateBond });
    if (kind === 'brushOff' || kind === 'changeSubject') fx.energy.push({ id: ctx.me, d: MISS_UPSIDE.easyEnergy });
  }
  return [{ p: 1, fx, success: m.move === 'on' || m.move === 'wrap' }];
}

/** Whether someone's shirt has a conversation prompt: anyone can ask them about it, or pick on it. */
export function hasPrompt(w: World, id: number): boolean {
  return w.people[id].shirt.prompt;
}

/**
 * What a question from `ctx.me` to `target` is about: the prompt on their shirt, if nobody here has
 * asked them about it yet; else something you know they love, if you haven't asked them about it yet;
 * else nothing in particular. Only then does the shirt or what they love help.
 */
export function questionAbout(ctx: Ctx, target: number): 'shirt' | 'love' | null {
  const asked = (about: 'shirt' | 'love', byMe: boolean) => ctx.c.plays.some((b) => b.card === 'ask' && b.target === target && b.about === about && (!byMe || b.actor === ctx.me));
  if (hasPrompt(ctx.w, target) && !asked('shirt', false)) return 'shirt';
  if (ctx.w.knows[ctx.me * ctx.w.n + target] === 1 && !asked('love', true)) return 'love';
  return null;
}

/** Whether `wearer`'s shirt draws `viewer` over: a prompt, on a shirt in the viewer's own style. */
export function drawnBy(w: World, viewer: number, wearer: number): boolean {
  return hasPrompt(w, wearer) && w.people[viewer].look === w.people[wearer].look;
}

/** Who a stand-up is for: whoever they just put down, or the victim in the latest mean story you know about them. */
function victimOf(ctx: Ctx, bully: number): number {
  if (ctx.last?.card === 'putdown' && ctx.last.actor === bully) return ctx.last.target;
  let latest: Story | null = null;
  for (const id of P(ctx).stories) {
    const s = freshStory(ctx.w, id);
    if (s?.true && s.mean && s.actor === bully && (!latest || s.id > latest.id)) latest = s;
  }
  return latest?.target ?? -1;
}

/**
 * The room decides: 3 in 6, +1 for each person here on your side, −1 for each on theirs. The victim is on
 * your side, and the bully's Friends are on theirs. The victim's Friends are never on the bully's side,
 * but only on yours if you're the victim or they like you more: being their friend doesn't mean
 * they'll speak up. Anyone else sides with whoever they like more. Between 1 in 6 and 5 in 6.
 */
export function standUpOdds(ctx: Ctx, t: number): number {
  let n: number = BULLYING.standUpStart;
  const victim = victimOf(ctx, t);
  for (const l of audience(ctx, true)) {
    if (l === t) continue;
    const likesMeMore = Math.sign(bond(ctx.w, l, ctx.me) - bond(ctx.w, l, t));
    if (l === victim) n++;
    else if (victim >= 0 && isFriend(ctx.w, l, victim)) n += ctx.me === victim ? 1 : Math.max(0, likesMeMore);
    else if (backsBully(ctx.w, l, t, victim)) n--;
    else n += likesMeMore;
  }
  return Math.min(BULLYING.standUpMax, Math.max(BULLYING.standUpMin, n)) / 6;
}

/**
 * A card's cost for this person, here, now (§7.2 trait cards; §8 rule 14). Outgoing: cards to the
 * table −1. Reserved: cards to a table of 4+ +1. Edgy: Tease and Brag −1. To someone of the other gender
 * you haven't met: +1. A shirt with a prompt:
 * asking its wearer something is free, and teasing or putting them down costs 1 less. A teacher in the
 * room: attacks +2. Reported by a teacher: mean cards +1 for a week. Asking more in a thread: 1, unless
 * you're sensitive.
 */
export function costOf(ctx: Ctx, key: string, target: number): number {
  const base = key.split(':')[0];
  const def = CARDS[base];
  const me = P(ctx);
  let cost = def.cost;
  if (def.aim === 'table' && cost > 0) {
    if (me.personality.E === 1) cost -= 1;
    if (me.personality.E === -1 && ctx.c.members.length >= 4) cost += 1;
  }
  // Asking about the prompt on someone's shirt is an easy opener.
  if (base === 'ask' && target >= 0 && questionAbout(ctx, target) === 'shirt') cost = 0;
  // Talking to someone of the other gender you haven't met takes more nerve at this age.
  if (def.aim === 'one' && target >= 0 && !ctx.w.met[ctx.me * ctx.w.n + target] && ctx.w.people[target].gender !== me.gender) cost += STRANGER_OTHER_GENDER_COST;
  // Asking more when someone tells you something: really listening takes effort, except for sensitive
  // people, who are tuned in to others anyway.
  if (key === 'respond' && ctx.c.thread && me.personality.N !== 1) {
    const m = threadMove(ctx.w, ctx.c, ctx.me, '');
    if (m && m.friend === ctx.me && m.move === 'on' && m.turn % 2 === 1) cost = THREAD.askMoreCost;
  }
  if (me.personality.A === -1 && ['tease', 'brag'].includes(base)) cost -= 1;
  if (def.kind === 'attack' && ctx.c.teacher) cost += 2;
  if ((base === 'tease' || base === 'putdown') && target >= 0 && hasPrompt(ctx.w, target)) cost -= 1;
  if ((def.mean || base === 'tease') && ctx.w.day < me.meanCostUntil) cost += 1;
  return Math.max(0, cost);
}

/**
 * Your cards (§7): the everyday moves everyone knows, and the things you can talk about (`topics`).
 * Playing a card doesn't use it up: ⚡ is what you spend. Worked out fresh each day from who you are, so
 * practicing, making friends and hearing stories all change it.
 */
export function collection(w: World, id: number): Set<string> {
  const p = w.people[id];
  const out = new Set(['ask', 'compliment', 'openup', 'invite', 'askout', 'joke', 'tease', 'putdown', 'standup', 'respond', 'respond:wrap', 'respond:miss:0', 'respond:miss:1']);
  if (p.partner >= 0) out.add('breakup');
  // A rumor you could make up about someone you can't stand (an Enemy, Bond −3 or lower), once a week.
  for (let o = 0; o < w.n && w.day - p.lastRumor >= 7; o++)
    if (o !== id && bond(w, id, o) <= -3) {
      out.add(`rumor:${o}`);
      break;
    }
  for (const key of topics(w, id)) out.add(key);
  return out;
}

/**
 * Every fresh story someone could pass on, newest first, except any they chose to let go. Not stories
 * about themselves: nobody tells a story about someone who's right there.
 */
export function storyChoices(w: World, id: number): string[] {
  const p = w.people[id];
  return [...p.stories]
    .filter((sid) => freshStory(w, sid) && w.stories[sid].actor !== id)
    .sort((a, b) => w.stories[b].day - w.stories[a].day)
    .map((sid) => `story:${sid}`)
    .filter((k) => !p.dropped.has(k));
}

/**
 * What someone can talk about: their hobbies, strong opinions and best skill (who they are), and the
 * stories they keep track of: their STORIES_KEPT newest, unless they chose otherwise.
 */
export function topics(w: World, id: number): string[] {
  const p = w.people[id];
  const out: string[] = [];
  for (const [i] of p.interests) out.push(`talk:${i}`);
  for (const t of [...p.opinions.keys()].filter((t) => Math.abs(p.opinions[t]) === 2).slice(0, 3)) out.push(`opinion:${t}:${Math.sign(p.opinions[t])}`);
  const best = ABILITIES.reduce((b, a) => (p.abilities[a] > p.abilities[b] ? a : b), ABILITIES[0]);
  if (p.abilities[best] >= 3) out.push(`help:${best}`, `brag:${best}`);
  return [...out, ...storyChoices(w, id).slice(0, STORIES_KEPT)];
}

/**
 * Whether a card can be played today, beyond its ⚡. Cards aren't used up, but some things only happen so
 * often: one story (or rumor) a day, and opening up once a week.
 */
export function canPlay(w: World, id: number, key: string): boolean {
  const p = w.people[id];
  if (key.startsWith('story:') || key.startsWith('rumor:')) {
    const told = [...p.used].reduce((t, [k, v]) => (k.startsWith('story:') || k.startsWith('rumor:') ? t + v : t), 0);
    if (told >= TELLS_PER_DAY) return false;
  }
  return !(key === 'openup' && p.openUpsThisWeek >= OPEN_UPS_PER_WEEK);
}

/**
 * What a card would do, with the repeat rule: saying the same thing to the same person again in one
 * conversation does nothing (a second compliment just sounds odd). Answering and standing up are exempt.
 */
export function outcomesFor(ctx: Ctx, key: string, target: number): Outcome[] {
  const [base, ...rest] = key.split(':');
  if (saidAlready(ctx, key, target)) return [{ p: 1, fx: noEffects(), success: false }];
  return CARDS[base].outcomes(ctx, target, rest.join(':'));
}

/** Whether `ctx.me` already said this card to this target in this conversation. */
export function saidAlready(ctx: Ctx, key: string, target: number): boolean {
  const base = key.split(':')[0];
  if (base === 'respond' || base === 'standup') return false;
  return ctx.c.plays.some((p) => p.actor === ctx.me && p.key === key && p.target === target);
}

export function cardName(key: string): string {
  return CARDS[key.split(':')[0]]?.name ?? key;
}
