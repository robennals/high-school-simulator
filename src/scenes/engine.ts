/**
 * Playing a scene: fill in its text with the cast, show each option's odds and the reasons for them, roll,
 * and apply the outcome to the same world the rest of the school lives in (Bond, Respect, Deference).
 */
import { newStory } from '../cards/convo';
import { CHALLENGE, ENERGY_MAX, FAVOR_DAYS } from '../cards/rules';
import { applyEffects, deference, noEffects } from '../cards/world';
import { contestWon, splitOff } from './crowds';
import { openedUpTo } from './knowing';
import { lunchTables } from './offscreen';
import type { Rng } from '../sim/rng';
import { chances, roll, total, type Result, type Rolled } from './roll';
import { drained, modsFor } from './mods';
import type { Beat, Effect, Mod, Option, Outcome, Role, SceneCtx, SceneTemplate } from './types';

const PRONOUNS = { boy: { he: 'he', him: 'him', his: 'his' }, girl: { he: 'she', him: 'her', his: 'her' } } as const;

/** Fill in {role}, {role.he}, {role.him}, {role.his} (and capitalized {role.He} …) with the cast. */
export function fill(text: string, ctx: SceneCtx): string {
  return text.replace(/\{(\w+)(?:\.(\w+))?\}/g, (whole, role: string, form?: string) => {
    const id = ctx.cast[role];
    if (id === undefined) throw new Error(`no one plays ${role} in "${text}"`);
    const p = ctx.w.people[id];
    if (!form) return p.name.split(' ')[0];
    const lower = form.toLowerCase() as 'he' | 'him' | 'his';
    const word = PRONOUNS[p.gender][lower];
    if (!word) throw new Error(`unknown form {${role}.${form}}`);
    return form[0] === form[0].toUpperCase() ? word[0].toUpperCase() + word.slice(1) : word;
  });
}

/** The options you can pick right now: available, and affordable. */
export function available(beat: Beat, ctx: SceneCtx): Option[] {
  return beat.options.filter((o) => (!o.when || o.when(ctx)) && (o.cost ?? 0) <= ctx.w.people[ctx.you].energy);
}

export interface Odds {
  mods: Mod[];
  mod: number;
  /** Chances in 36ths. */
  chances: Record<Result, number>;
}

/** The printed odds for an option, with every reason. Being drained always counts. */
export function oddsOf(o: Option, ctx: SceneCtx): Odds | null {
  if (!o.roll) return null;
  const mods = modsFor(ctx, [...o.roll, drained]);
  const mod = total(mods);
  return { mods, mod, chances: chances(mod) };
}

export interface Played {
  rolled: Rolled | null;
  outcome: Outcome;
  text: string;
}

/** Pay for the option, roll if it needs one, and apply what happens. */
export function choose(o: Option, ctx: SceneCtx, rng: Rng, force?: Result): Played {
  const me = ctx.w.people[ctx.you];
  me.energy -= o.cost ?? 0;
  const odds = oddsOf(o, ctx);
  let rolled: Rolled | null = null;
  let result: Result = 'hit';
  if (odds) {
    rolled = force ? { dice: [0, 0], mod: odds.mod, result: force } : roll(rng, odds.mods);
    result = rolled.result;
  }
  const outcome = (result === 'mixed' ? o.mixed : result === 'miss' ? o.miss : o.hit) ?? o.hit;
  apply(outcome.fx, ctx);
  // Opening up to someone: if they're two-faced, it may get around.
  if (o.move === 'openup') {
    const to = outcome.fx.flatMap((e) => (e.kind === 'bond' && e.d > 0 && (e.a === 'you' || e.b === 'you') ? [ctx.cast[e.a === 'you' ? e.b : e.a]] : []));
    openedUpTo(ctx.w, to.filter((x) => x !== undefined && x !== ctx.you), rng);
  }
  return { rolled, outcome, text: fill(outcome.text, ctx) };
}

/** Everyone here but the named roles' people. */
function watchers(ctx: SceneCtx, except: number[]): number[] {
  return [ctx.you, ...ctx.present].filter((p) => !except.includes(p));
}

function id(ctx: SceneCtx, role: Role): number {
  const v = ctx.cast[role];
  if (v === undefined) throw new Error(`no one plays ${role}`);
  return v;
}

/** Apply an outcome's effects by the shared rules (first impressions, the depth rule, taking sides). */
export function apply(effects: readonly Effect[], ctx: SceneCtx) {
  const w = ctx.w;
  const here = [ctx.you, ...ctx.present];
  for (const e of effects) {
    const fx = noEffects();
    switch (e.kind) {
      case 'bond':
        fx.bond.push({ a: id(ctx, e.a), b: id(ctx, e.b), d: e.d });
        break;
      case 'bondWatchers': {
        const b = id(ctx, e.b);
        for (const l of watchers(ctx, [b, ...(e.except ?? []).map((r) => id(ctx, r))])) fx.bond.push({ a: l, b, d: e.d, reaction: true });
        break;
      }
      case 'win': {
        // A status contest, decided in front of everyone here. Someone already well above has nothing to prove.
        const winner = id(ctx, e.winner);
        const loser = id(ctx, e.loser);
        if (deference(w, loser, winner) - deference(w, winner, loser) >= CHALLENGE.beneathNotice) break;
        const d = CHALLENGE.winBy;
        fx.deference.push({ from: loser, to: winner, d }, { from: winner, to: loser, d: -d });
        for (const l of watchers(ctx, [winner, loser])) fx.deference.push({ from: l, to: winner, d }, { from: l, to: loser, d: -d });
        applyEffects(w, fx, ctx.you, here);
        contestWon(w, winner, loser, here);
        continue;
      }
      case 'respect': {
        const to = id(ctx, e.to);
        const from = e.from === 'watchers' ? watchers(ctx, [to]) : [id(ctx, e.from)];
        for (const f of from) fx.respect.push({ from: f, to, d: e.d });
        break;
      }
      case 'energy': {
        const me = w.people[ctx.you];
        me.energy = Math.max(0, Math.min(ENERGY_MAX, me.energy + e.d));
        break;
      }
      case 'grades': {
        const me = w.people[ctx.you];
        me.grades = Math.max(0, Math.min(10, me.grades + e.d));
        break;
      }
      case 'story': {
        const s = newStory(w, e.story, id(ctx, e.actor), id(ctx, e.target), true, e.story !== 'turneddown');
        if (e.story === 'turneddown') s.embarrassing = true;
        for (const p of here) w.people[p].stories.add(s.id);
        break;
      }
      case 'favor':
        w.people[ctx.you].favors.set(id(ctx, e.debtor), w.day + FAVOR_DAYS);
        break;
      case 'hangout':
        w.hangouts.push([ctx.you, id(ctx, e.with)]);
        break;
      case 'split':
        splitOff(w, ctx.you, e.with.map((r) => id(ctx, r)), lunchTables(w));
        break;
    }
    applyEffects(w, fx, ctx.you, here);
  }
}

/** A scene being played: its template, who's in it, and the beat it's on. */
export interface SceneRun {
  template: SceneTemplate;
  ctx: SceneCtx;
  beat: string | null;
}

export function startScene(template: SceneTemplate, ctx: Omit<SceneCtx, 'cast'>): SceneRun | null {
  const cast = template.cast(ctx);
  if (!cast) return null;
  return { template, ctx: { ...ctx, cast: { ...cast, you: ctx.you } }, beat: template.start };
}

/** Play one option in the current beat and move on. */
export function step(run: SceneRun, o: Option, rng: Rng, force?: Result): Played {
  const played = choose(o, run.ctx, rng, force);
  run.beat = played.outcome.next ?? null;
  return played;
}
