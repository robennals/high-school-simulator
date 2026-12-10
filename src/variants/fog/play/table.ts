/**
 * The table rules: a way to run the player's conversations with no hidden AI strategy. Everyone else acts by simple rules anyone can follow:
 *
 * - Anyone owed a turn goes first: whoever the last line was said to answers it, and whoever a story is
 *   waiting on carries it on.
 * - Otherwise turns go round: the player, then the next person round the table, then the player again,
 *   so everyone at the table gets a say, not just whoever the player talks to.
 * - What they say: a card drawn from their deck. Each person's deck is built from who they are (their
 *   hobbies, opinions, personality).
 * - Who they say it to: whoever at the table they like most; a tease goes to whoever they like least, and
 *   a put-down to the least popular person there.
 *
 * Conversations the player isn't in run as before (src/variants/fog/cards/policy.ts), so the school around the
 * player behaves the same.
 */
import { CALLS_FOR_ANSWER, CARDS, canPlay, costOf, saidAlready, topics, type Ctx } from '../cards/cards';
import type { Session } from '../cards/convo';
import type { Intent } from '../cards/policy';
import { LEVEL } from '../cards/rules';
import { INTERESTS } from '../../../sim/content';
import { threadWaitsFor } from '../cards/threads';
import type { World } from '../cards/types';
import { bond, isFriend } from '../cards/world';

/**
 * Someone's deck: each card they might draw, with how many copies (more copies, likelier). Situational
 * cards are left out when they can't be played (no fresh story, nobody to open up to).
 */
export function deckOf(w: World, id: number): [string, number][] {
  const p = w.people[id];
  const T = p.personality;
  const deck: [string, number][] = [
    ['ask', 2 + (T.O === 1 ? 1 : 0)],
    ['compliment', 1 + (T.A === 1 ? 1 : 0)],
    ['joke', 1 + (p.abilities.humor >= 3 ? 1 : 0)],
    ['tease', 1 + (T.A === -1 ? 1 : 0)],
    ['openup', 1],
    ['invite', 1],
  ];
  // Edgy, status-hungry people carry a put-down.
  if (T.A === -1 && T.statusDrive === 2) deck.push(['putdown', 1]);
  // A hobby they're really into is twice as likely to come up.
  for (const key of topics(w, id)) {
    const hobby = INTERESTS.find((i) => key === `talk:${i}`);
    deck.push([key, hobby ? (p.interests.get(hobby) ?? 1) : 1]);
  }
  return deck;
}

/**
 * Someone other than the player who's owed a turn right now: whoever the last line was said to (they
 * answer), or whoever a story is waiting on. −1 if nobody is.
 */
export function owedTurn(w: World, s: Session): number {
  const others = s.c.members.filter((m) => m !== w.playerId);
  const last = s.c.plays.at(-1);
  if (last && last.target >= 0 && last.target !== w.playerId && last.actor !== last.target && others.includes(last.target) && CALLS_FOR_ANSWER.has(last.card)) return last.target;
  return others.find((m) => threadWaitsFor(w, s.c, m) && (s.c.thread?.owner === m || s.c.thread?.friend === m)) ?? -1;
}

/** The next person round the table after `after`, other than the player (−1 if there's nobody). */
export function nextRound(w: World, s: Session, after: number): number {
  const others = s.c.members.filter((m) => m !== w.playerId);
  return others.length ? others[(others.indexOf(after) + 1) % others.length] : -1;
}

/**
 * What `id` says on their turn. Answering comes first (Respond), then carrying on a story; otherwise
 * a card drawn from their deck, said to whoever there they like most.
 */
export function drawMove(w: World, s: Session, id: number): Intent {
  const c = s.c;
  const ctx: Ctx = { w, c, me: id, last: c.plays.at(-1) ?? null };
  const say = (key: string, target: number): Intent => ({ urgency: 1, key, target, cost: costOf(ctx, key, target), score: 0 });
  const respond = CARDS.respond.targets(ctx, '');
  if (respond.length) return say('respond', respond[0]);
  // Someone was just put down: their friends stand up for them.
  const standup = CARDS.standup.targets(ctx, '');
  const last = ctx.last;
  if (standup.length && last?.card === 'putdown' && isFriend(w, id, last.target)) return say('standup', standup[0]);
  const playable = deckOf(w, id).flatMap(([key, copies]): [string, number, number][] => {
    const [base, ...rest] = key.split(':');
    if (!canPlay(w, id, key)) return [];
    const targets = CARDS[base].targets(ctx, rest.join(':')).filter((t) => !saidAlready(ctx, key, t) && costOf(ctx, key, t) <= w.people[id].energy);
    if (!targets.length) return [];
    // Opening up and inviting only go to someone they already like.
    const liked = targets.filter((t) => (base === 'openup' || base === 'invite' ? bond(w, id, t) >= LEVEL.friendly : true));
    if (!liked.length) return [];
    // Kind things go to whoever they like most; a tease to whoever they like least; a put-down to the least
    // popular person there (and of those, whoever they like least).
    const score = (t: number) => (base === 'putdown' ? -w.standing[t] * 100 - bond(w, id, t) : base === 'tease' ? -bond(w, id, t) : bond(w, id, t));
    const target = liked.reduce((a, b) => (score(b) > score(a) ? b : a));
    return [[key, copies, target]];
  });
  if (!playable.length) return { urgency: 0, key: '', target: -1, cost: 0, score: 0 };
  let r = w.rng.next() * playable.reduce((t, [, n]) => t + n, 0);
  const [key, , target] = playable.find(([, n]) => (r -= n) <= 0) ?? playable[playable.length - 1];
  return say(key, target);
}
