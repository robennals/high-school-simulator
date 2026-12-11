/** How much people like each other, and the two ways it changes in front of others: kindness and attacks. */
import { clamp } from '../../../sim/rng';
import { PLAYER, TUNING, type World } from './types';

export function like(w: World, a: number, b: number): number {
  return w.L[a * w.n + b];
}

/** Set a liking outright (for creating a world, and for tests). */
export function setLike(w: World, a: number, b: number, value: number): void {
  w.L[a * w.n + b] = clamp(value, -100, 100);
}

/**
 * Change how much a likes b. Changes in how much someone likes the player are logged with their cause;
 * `seen` is false for things that happened out of the player's sight.
 */
export function addLike(w: World, a: number, b: number, delta: number, cause: string, seen = true): void {
  if (a === b || delta === 0) return;
  const before = like(w, a, b);
  setLike(w, a, b, before + delta);
  const actual = like(w, a, b) - before;
  if (b === PLAYER && a !== PLAYER && actual !== 0) w.changes.push({ day: w.day, person: a, delta: actual, cause, seen });
}

/** Common ground scales how much the player's friendly moves land with someone. */
export function commonScale(w: World, person: number): number {
  return TUNING.commonBase + TUNING.commonStep * w.people[person].traits.common;
}

/**
 * The actor is friendly to the target, raising the target's liking of them by `amount`. Each witness's
 * liking of the actor moves by k × (their liking of the target) / 100: kindness to someone a witness
 * likes raises you in their eyes, and kindness to someone they dislike lowers you.
 */
export function friendly(w: World, actor: number, target: number, amount: number, witnesses: number[], cause: string): void {
  addLike(w, target, actor, amount, cause);
  for (const x of witnesses) {
    if (x === actor || x === target) continue;
    const shift = (TUNING.witnessK * like(w, x, target)) / 100;
    addLike(w, x, actor, shift, `saw ${who(w, actor)} be kind to ${who(w, target)}`);
  }
  if (actor !== PLAYER && target !== PLAYER && amount > 0) seeTie(w, actor, target, amount, witnesses);
}

/**
 * The actor puts the target down. It never raises anyone's liking of the actor: witnesses who like the
 * target think less of the actor, witnesses who dislike the target notice but don't warm to them, and
 * nice witnesses lose a little more. The attacker gains only Noticed, and the attack is remembered.
 */
export function attack(w: World, actor: number, target: number, amount: number, witnesses: number[], cause: string): void {
  addLike(w, target, actor, -Math.abs(amount), cause);
  const present = witnesses.filter((x) => x !== actor && x !== target);
  for (const x of present) {
    const fondness = like(w, x, target);
    let shift = fondness > 0 ? (-TUNING.witnessK * fondness) / 100 : 0;
    if (w.people[x].traits.niceness > 0) shift -= TUNING.niceWitnessCost;
    addLike(w, x, actor, shift, `saw ${who(w, actor)} put ${who(w, target)} down`);
  }
  const p = w.people[actor];
  p.noticed += present.length;
  p.meanness += 1;
  w.attacks.push({ actor, target, day: w.day, knowers: [target, ...present] });
}

/** The player sees two people being friendly in a cluster they're in: a line on their graph. */
function seeTie(w: World, a: number, b: number, amount: number, witnesses: number[]): void {
  if (!witnesses.includes(PLAYER)) return;
  const key = a < b ? `${a}:${b}` : `${b}:${a}`;
  w.know.ties[key] = (w.know.ties[key] ?? 0) + amount;
}

/** Record a friendly moment between two others that the player saw (used where no liking rule runs). */
export function sawFriendly(w: World, a: number, b: number, amount: number, present: number[]): void {
  seeTie(w, a, b, amount, present);
}

/** A first name for causes: "you" for the player. */
export function who(w: World, id: number): string {
  return id === PLAYER ? 'you' : w.people[id].name.split(' ')[0];
}
