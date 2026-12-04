/**
 * Helpers for casting a scene: picking who plays each part from the people who are actually here, by the
 * same state the rest of the game uses (Bond, rank, personality, abilities).
 */
import { LEVEL } from '../cards/rules';
import { bond, friendsOf, isFriend, outranks } from '../cards/world';
import { crowds } from './crowds';
import type { SceneCtx } from './types';

export type CastCtx = Omit<SceneCtx, 'cast'>;

/** People here other than `not`. */
export const here = (ctx: CastCtx, not: number[] = []) => ctx.present.filter((p) => !not.includes(p));

/** Your Friends here (Bond 8+). */
export const friends = (ctx: CastCtx, not: number[] = []) => here(ctx, not).filter((p) => isFriend(ctx.w, ctx.you, p));

/** People here you barely know (Bond 0–3). */
export const strangers = (ctx: CastCtx, not: number[] = []) =>
  here(ctx, not).filter((p) => {
    const b = bond(ctx.w, ctx.you, p);
    return b >= 0 && b < LEVEL.friendly;
  });

/** People here who aren't your friends and sit near you on the ladder: the ones who'd compete with you. */
export function rivals(ctx: CastCtx, not: number[] = [], within = 30): number[] {
  const mine = ctx.w.rank[ctx.you];
  return here(ctx, not).filter((p) => !isFriend(ctx.w, ctx.you, p) && Math.abs(ctx.w.rank[p] - mine) <= within);
}

/** How far up the ladder someone has to be to count as above you, for casting. */
const LADDER_GAP = 5;

/**
 * People here above you: they outrank you, or they're well above you on the ladder. (Early in the year
 * nobody outranks anybody face to face yet, but the ladder already has a shape.)
 */
export const above = (ctx: CastCtx, not: number[] = []) => here(ctx, not).filter((p) => outranks(ctx.w, p, ctx.you) || ctx.w.rank[p] >= ctx.w.rank[ctx.you] + LADDER_GAP);

/** People here below you, the same way. */
export const below = (ctx: CastCtx, not: number[] = []) => here(ctx, not).filter((p) => outranks(ctx.w, ctx.you, p) || ctx.w.rank[p] <= ctx.w.rank[ctx.you] - LADDER_GAP);

/** The one most likely to start something: edgy and status-hungry first. */
export function edgiest(ctx: CastCtx, ids: number[]): number | undefined {
  const score = (p: number) => {
    const T = ctx.w.people[p].personality;
    return T.statusDrive * 2 + (T.A === -1 ? 2 : T.A === 1 ? -2 : 0) + ctx.w.rng.next();
  };
  return ids.length ? ids.reduce((a, b) => (score(b) > score(a) ? b : a)) : undefined;
}

/** A random one, or undefined if there's no one. */
export const any = (ctx: CastCtx, ids: number[]) => (ids.length ? ctx.w.rng.pick(ids) : undefined);

/** Whether `a` and `b` are friends with each other. */
export const friendsWith = (ctx: CastCtx, a: number, b: number) => isFriend(ctx.w, a, b);

/** Whether `p` has a Friend among the people here (so a put-down of them would cost the bully). */
export const hasFriendHere = (ctx: CastCtx, p: number) => ctx.present.some((o) => o !== p && isFriend(ctx.w, o, p));

/** Whether the player is going out with someone. */
export const single = (ctx: CastCtx) => ctx.w.people[ctx.you].partner < 0;

/** The player's best ability and its level. */
export function best(ctx: CastCtx) {
  const a = ctx.w.people[ctx.you].abilities;
  return (Object.keys(a) as (keyof typeof a)[]).reduce((x, y) => (a[y] > a[x] ? y : x));
}

/** Everyone in the school who isn't here (and isn't you or `not`): for parts played off-stage. */
export function elsewhere(ctx: CastCtx, not: number[] = []): number[] {
  const out: number[] = [];
  for (let p = 0; p < ctx.w.n; p++) if (p !== ctx.you && !ctx.present.includes(p) && !not.includes(p)) out.push(p);
  return out;
}

/** Your Friends anywhere in the school, for scenes away from everyone (a call, a text). */
export const friendsAnywhere = (ctx: CastCtx) => friendsOf(ctx.w, ctx.you);

/** People here who aren't your Friends. */
export const notFriends = (ctx: CastCtx, not: number[] = []) => here(ctx, not).filter((p) => !isFriend(ctx.w, ctx.you, p));

/** Of `ids`, the one who scores highest, with a random tie-break. */
export function most(ctx: CastCtx, ids: number[], score: (p: number) => number): number | undefined {
  const s = (p: number) => score(p) + ctx.w.rng.next();
  return ids.length ? ids.reduce((a, b) => (s(b) > s(a) ? b : a)) : undefined;
}

/** Your crowd-mates here (crowd rule 1), and your crowd's leader if they're here and it isn't you. */
export function crowdHere(ctx: CastCtx): { mates: number[]; leader: number | undefined } {
  const c = crowds(ctx.w);
  const t = c.of[ctx.you];
  if (t < 0) return { mates: [], leader: undefined };
  const lead = c.leader.get(t);
  return { mates: here(ctx).filter((p) => c.of[p] === t), leader: lead !== ctx.you && ctx.present.includes(lead!) ? lead : undefined };
}
