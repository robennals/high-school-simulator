/**
 * The modifier rules: the printed reasons a roll is easier or harder. Every one names something the
 * player can see and learn from — who likes you, who outranks you, who's on your side, what you're good at.
 */
import { LEVEL } from '../cards/rules';
import { bond, isFriend, outranks } from '../cards/world';
import { best } from './cast';
import { crowds, side } from './crowds';
import { shortName } from './names';
import type { Ability, ModRule, Role, SceneCtx } from './types';

const first = (ctx: SceneCtx, id: number) => shortName(ctx.w, id);

/** Someone's manner, as anyone can see it: warm, sharp, or easygoing. */
export type Manner = 'warm' | 'sharp' | 'easygoing';
export const mannerOf = (ctx: Pick<SceneCtx, 'w'>, id: number): Manner => {
  const A = ctx.w.people[id].personality.A;
  return A === 1 ? 'warm' : A === -1 ? 'sharp' : 'easygoing';
};

/**
 * How `role` feels about you: a Friend +2, Friendly +1, Cool or worse −1. If you don't know each other yet,
 * it's their manner: warm +1, sharp −1.
 */
export const likes =
  (role: Role): ModRule =>
  (ctx) => {
    const id = ctx.cast[role];
    const b = bond(ctx.w, ctx.you, id);
    if (b >= LEVEL.friends) return [{ d: 2, why: `${first(ctx, id)} is your friend` }];
    if (b >= LEVEL.friendly) return [{ d: 1, why: `${first(ctx, id)} likes you` }];
    if (b <= LEVEL.cool) return [{ d: -1, why: `${first(ctx, id)} doesn't like you` }];
    const m = mannerOf(ctx, id);
    if (m === 'warm') return [{ d: 1, why: `${first(ctx, id)} is warm` }];
    if (m === 'sharp') return [{ d: -1, why: `${first(ctx, id)} is sharp` }];
    return [];
  };

/** How far apart two places on the ladder have to be to count, when neither outranks the other face to face. */
const LADDER_GAP = 40;
const placeOf = (ctx: SceneCtx, id: number) => [...ctx.w.rank].filter((r) => r >= ctx.w.rank[id]).length;

/**
 * Rank between you and `role`: they outrank you −1; you outrank them +1. If neither of you does yet, the
 * ladder: they're far above you (40+ places) −1, far below +1.
 */
export const rank =
  (role: Role): ModRule =>
  (ctx) => {
    const id = ctx.cast[role];
    if (outranks(ctx.w, id, ctx.you)) return [{ d: -1, why: `${first(ctx, id)} outranks you` }];
    if (outranks(ctx.w, ctx.you, id)) return [{ d: 1, why: `you outrank ${first(ctx, id)}` }];
    const gap = placeOf(ctx, ctx.you) - placeOf(ctx, id);
    if (gap >= LADDER_GAP) return [{ d: -1, why: `${first(ctx, id)} is way above you on the ladder` }];
    if (gap <= -LADDER_GAP) return [{ d: 1, why: `you’re way above ${first(ctx, id)} on the ladder` }];
    return [];
  };

/** Whether `role` is into `interest`: really into it +1, and you're into it too +1. */
export const into =
  (role: Role, interest: string): ModRule =>
  (ctx) => {
    const id = ctx.cast[role];
    const theirs = ctx.w.people[id].interests.get(interest as never);
    const out = [];
    if (theirs === 2) out.push({ d: 1, why: `${first(ctx, id)} loves ${interest}` });
    if (ctx.w.people[ctx.you].interests.has(interest as never)) out.push({ d: 1, why: `you’re into ${interest} too` });
    return out;
  };

/** Whether `role` is loud (loves a laugh) +1 or quiet −1: for jokes. */
export const loud =
  (role: Role): ModRule =>
  (ctx) => {
    const id = ctx.cast[role];
    const E = ctx.w.people[id].personality.E;
    return E === 1 ? [{ d: 1, why: `${first(ctx, id)} is loud and loves a laugh` }] : E === -1 ? [{ d: -1, why: `${first(ctx, id)} is quiet` }] : [];
  };

/**
 * The room decides: everyone watching sides with you or with `against`. Friends back friends; a crowd backs
 * its own against outsiders; anyone else adds up how much more they like you and give way to you than to them. More on your side
 * +1, a lot more +2 (and the same the other way).
 */
export const room =
  (against: Role): ModRule =>
  (ctx) => {
    const them = ctx.cast[against];
    const c = crowds(ctx.w);
    let mine = 0;
    let theirs = 0;
    for (const l of ctx.present) {
      if (l === them || Object.values(ctx.cast).includes(l)) continue;
      const s = side(ctx.w, c, l, ctx.you, them);
      if (s > 0) mine++;
      else if (s < 0) theirs++;
    }
    if (mine === theirs) return [];
    const d = mine > theirs ? (mine >= theirs + 2 ? 2 : 1) : theirs >= mine + 2 ? -2 : -1;
    return [{ d, why: `the room is ${d > 0 ? 'with you' : `with ${first(ctx, them)}`} (${mine}–${theirs})` }];
  };

/** Your Friends here: +1 for one, +2 for two or more. */
export const friendsHere: ModRule = (ctx) => {
  const n = ctx.present.filter((p) => isFriend(ctx.w, ctx.you, p) && !Object.values(ctx.cast).includes(p)).length;
  return n ? [{ d: Math.min(2, n), why: n === 1 ? 'a friend of yours is here' : `${n} of your friends are here` }] : [];
};

const SKILL: Record<Ability, string> = { humor: 'Humor', athletics: 'Athletics', academics: 'Academics', arts: 'Arts', style: 'Style', tech: 'Tech' };

/** What you're good at: 5 +2, 3–4 +1, 0–1 −1. */
export const skill =
  (a: Ability): ModRule =>
  (ctx) => {
    const v = ctx.w.people[ctx.you].abilities[a];
    if (v >= 5) return [{ d: 2, why: `${SKILL[a]} ${v}` }];
    if (v >= 3) return [{ d: 1, why: `${SKILL[a]} ${v}` }];
    if (v <= 1) return [{ d: -1, why: `${SKILL[a]} ${v}` }];
    return [];
  };

/** Your best ability, whatever it is ("Arts 5 +2"): read at roll time, so one option fits every player. */
export const bestSkill: ModRule = (ctx) => skill(best(ctx))(ctx);

/** Low on energy: 3⚡ or less −1. */
export const drained: ModRule = (ctx) => (ctx.w.people[ctx.you].energy <= 3 ? [{ d: -1, why: "you're drained" }] : []);

/** All the rules a roll uses, worked out for this scene. */
export function modsFor(ctx: SceneCtx, rules: readonly ModRule[]) {
  return rules.flatMap((r) => r(ctx));
}
