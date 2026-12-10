/**
 * What the player could say this moment: every card they can play, at whom, what it costs, the line
 * they'd say, and its printed effect. The effect is worked out from the card's own outcomes, so it
 * can't drift from the rules. When someone is telling the player something, Respond becomes the reply
 * cards (Ask more, Wrap up kindly, and the ways of breaking the flow), each with its own effect.
 */
import { CARDS, canPlay, costOf, outcomesFor, saidAlready, type Ctx, type Outcome } from '../cards/cards';
import { phrase, transcript, type Spoken } from '../cards/lines';
import { playOf, type Session } from '../cards/convo';
import type { Intent } from '../cards/policy';
import { threadMissKind, threadMove, threadWaitsFor } from '../cards/threads';
import type { Check, Depends, World } from '../cards/types';
import type { Knowledge } from './knowledge';
import { cardHelp, cardTitle, type CardHelp, type ReplyRole } from './cardText';

/** Whether a card will land, as far as the player can tell. */
export type Result = 'lands' | 'flat' | 'depends';

export interface Option {
  key: string;
  target: number;
  /** The card's name on screen. */
  title: string;
  /** The back of the card. */
  help: CardHelp;
  cost: number;
  /** What the player would say. */
  line: Spoken;
  /** The printed effect, in words. */
  effect: string;
  /** In a thread, the reply this card makes; null for every other card. */
  reply: ReplyRole | null;
  /** For a card that can land or fall flat: what it depends on that the player doesn't know yet. */
  unknown: Depends[];
  /** Whether it will land, as far as the player can tell. */
  result: Result;
  /** It follows on from what was just said (rather than changing the subject). */
  follows: boolean;
}

/**
 * How a card's results read when they'd give away something the player doesn't know: whether
 * someone's far more popular (a compliment that falls flat), or who their friends are (who's impressed
 * by a put-down).
 */
const FOGGY_EFFECTS: Record<string, (them: string) => string> = {
  compliment: (them) => `If it lands: ${them} ♥+2. If it falls flat: nothing happens, unless it looks like sucking up; then the others respect you less.`,
  putdown: (them) => `If it lands: ${them} likes you far less, and everyone watching respects you more (★+2), except their friends. If it falls flat: it still hurts them, and the others think less of you.`,
};

/** What a card depending on something unknown depends on, in words. */
const DEPENDS_ON: Record<Depends['on'], string> = {
  personality: 'what they’re like',
  popularity: 'how popular they are',
  friends: 'who their friends are',
};

/**
 * What the player can tell about whether a card will land, given what they know (the fog of war): it
 * will for sure, it won't, or it depends on things they don't know yet.
 */
function seenOf(check: Check, known: Knowledge | null, people: number[], me: number): { unknown: Depends[]; result: Result } {
  const knows = (d: Depends) =>
    !known ||
    (d.on === 'popularity'
      ? known.popularity.has(d.of)
      : d.on === 'personality'
        ? known.personality.has(d.of)
        : people.every((l) => l === d.of || l === me || known.ties.get(l)?.has(d.of) || known.ties.get(d.of)?.has(l)));
  const unknown = (check.depends ?? []).filter((d) => !knows(d));
  const hidden = new Set(unknown.filter((d) => d.applies).map((d) => d.why));
  const total = check.mods.filter((m) => !hidden.has(m.why)).reduce((t, m) => t + m.d, 0);
  const worst = total + unknown.filter((d) => d.d < 0).reduce((t, d) => t + d.d, 0);
  const best = total + unknown.filter((d) => d.d > 0).reduce((t, d) => t + d.d, 0);
  return { unknown, result: worst >= 0 ? 'lands' : best < 0 ? 'flat' : 'depends' };
}

/** A name for someone. */
export type Namer = (id: number) => string;

/** Every way the player could play a card this moment. */
export function playerOptions(w: World, s: Session, name: Namer, known: Knowledge | null = null): Option[] {
  const me = w.playerId;
  const c = s.c;
  const last = c.plays.at(-1) ?? null;
  const ctx: Ctx = { w, c, me, last };
  const owned = s.owned.get(me);
  if (!owned) return [];
  const said = transcript(c);
  const waitedOn = !!c.thread && threadWaitsFor(w, c, me);
  const out: Option[] = [];
  for (const key of owned) {
    const [base, ...rest] = key.split(':');
    const def = CARDS[base];
    if (!def || !canPlay(w, me, key)) continue;
    const arg = rest.join(':');
    const m = base === 'respond' ? threadMove(w, c, me, arg) : undefined;
    const reply: ReplyRole | null = waitedOn && m ? replyRole(me, arg, m) : null;
    for (const target of def.targets(ctx, arg)) {
      const cost = costOf(ctx, key, target);
      if (cost > w.people[me].energy) continue;
      const outcomes = outcomesFor(ctx, key, target);
      const play = playOf(w, c, me, key, target, m);
      play.success = outcomes[0]?.success;
      const repeat = saidAlready(ctx, key, target);
      const check = repeat ? null : (def.check?.(ctx, target, arg) ?? null);
      const words = (os: Outcome[]) => [answerOf(base, target, os, name), describe(w, me, os, name)].filter(Boolean).join('. ');
      const fog = check ? seenOf(check, known, [...c.members, ...c.onlookers], me) : { unknown: [], result: 'lands' as Result };
      const landed = () => `${words([outcomes[0]]) || 'no change'}${extraOf(reply, true)}`;
      const flat = () => `${words([outcomes[1]]) || 'nothing happens'}${extraOf(reply, false)}`;
      // What you can tell: what will happen, or both, and what it depends on. What a card does can give
      // away what you don't know: then it's said in general terms.
      const effect = repeat
        ? 'You already said this to them: no effect.'
        : !check
          ? (words(outcomes) || 'No change') + extraOf(reply, true)
          : fog.result === 'lands'
            ? `${landed()}.`
            : fog.result === 'flat'
              ? `It’ll fall flat: ${flat()}.`
              : `${FOGGY_EFFECTS[base]?.(name(target)) ?? `If it lands: ${landed()}. If it falls flat: ${flat()}.`} Depends on ${[...new Set(fog.unknown.map((d) => DEPENDS_ON[d.on]))].join(' and ')}.`;
      const line = phrase(w, c, c.plays, said, play);
      out.push({ key, target, title: cardTitle(key, reply), help: cardHelp(key, reply), cost, line, effect, reply, follows: line.follows, ...fog });
    }
  }
  // Replies first, deepest first, so the choice reads in order: go on, stop kindly, or break the flow.
  const order: ReplyRole[] = ['tellMore', 'askMore', 'wrap'];
  const rank = (o: Option) => (o.reply ? (order.includes(o.reply) ? order.indexOf(o.reply) : order.length) : order.length + 1);
  return out.sort((a, b) => rank(a) - rank(b));
}

/** Which reply a Respond card makes in a thread. */
function replyRole(me: number, arg: string, m: NonNullable<ReturnType<typeof threadMove>>): ReplyRole {
  if (m.owner === me) return 'tellMore';
  if (arg === '') return 'askMore';
  if (arg === 'wrap') return 'wrap';
  return threadMissKind(m);
}

/** What a reply does besides ♥, ★ and ⚡: whether the story ends, and what you learn. */
function extraOf(reply: ReplyRole | null, landed: boolean): string {
  if (!reply || reply === 'tellMore') return '';
  if (reply === 'askMore') return landed ? ', and they tell you more' : ': too soon, they back off and the story ends';
  if (reply === 'pry') return '. The story ends, but you find out what they love.';
  return '. The story ends there.';
}

/** For asking someone something, whether they'll say yes, since that's most of what the card does. */
function answerOf(base: string, target: number, outcomes: Outcome[], name: Namer): string {
  if (base !== 'invite' && base !== 'askout') return '';
  const yes = outcomes.every((o) => o.success);
  if (base === 'invite') return yes ? `${name(target)} says yes: you hang out after school, just you two` : `${name(target)} says no: you need to be Friendly (♥4) first`;
  return yes ? `${name(target)} says yes` : `${name(target)} says no`;
}

/** Options grouped by card (one card per key), in the order they came. */
export function byCard(options: Option[]): Option[][] {
  const groups = new Map<string, Option[]>();
  for (const o of options) groups.set(o.key, [...(groups.get(o.key) ?? []), o]);
  return [...groups.values()];
}

/** The printed effect of a card on the player's own relationships, in a few words. */
export function describe(w: World, me: number, outcomes: Outcome[], name: Namer): string {
  const parts = outcomes.map((o) => {
    const bits: string[] = [];
    const bonds = new Map<number, number>();
    for (const e of o.fx.bond) {
      const other = e.a === me ? e.b : e.b === me ? e.a : -1;
      if (other >= 0) bonds.set(other, (bonds.get(other) ?? 0) + e.d);
    }
    const byChange = new Map<number, number[]>();
    for (const [id, d] of bonds) if (d) byChange.set(d, [...(byChange.get(d) ?? []), id]);
    for (const [d, ids] of [...byChange].sort((a, b) => b[0] - a[0])) bits.push(`${ids.length > 2 ? `${ids.length} people` : ids.map(name).join(' and ')} ♥${signed(d)}`);
    let respect = 0;
    const respecters: number[] = [];
    for (const e of o.fx.respect)
      if (e.to === me && e.d) {
        respect = e.d;
        respecters.push(e.from);
      }
    if (respecters.length) bits.push(`${respecters.length > 2 ? `${respecters.length} people` : respecters.map(name).join(' and ')} ★${signed(respect)}`);
    const energy = o.fx.energy.filter((e) => e.id === me).reduce((t, e) => t + e.d, 0);
    if (energy) bits.push(`⚡${signed(energy)}`);
    return bits.join(', ');
  });
  if (outcomes.length === 1) return parts[0];
  for (let i = 0; i < parts.length; i++) parts[i] ||= 'no change';
  const chance = (p: number) => `${Math.round(p * 6)} in 6`;
  return outcomes.map((o, i) => `${chance(o.p)}: ${parts[i]}`).join('. Otherwise ');
}

function signed(d: number): string {
  return d > 0 ? `+${d}` : `${d}`;
}

/** The player's choice for the moment as an intent: say it, or stay quiet (null). */
export function playerIntent(o: Option | null): Intent {
  if (!o) return { urgency: 0, key: '', target: -1, cost: 0, score: 0 };
  return { urgency: 1, key: o.key, target: o.target, cost: o.cost, score: 0 };
}
