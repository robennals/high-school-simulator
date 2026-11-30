/**
 * A day of the scene game (docs/design/scenes.md): before school, a class, lunch, after school and an
 * evening. In each you pick where to be; the storyteller deals a scene that fits the people there, or a
 * quiet moment; the rest of the school lives its own day off-screen.
 */
import { CHALLENGE, ENERGY_MAX, ENERGY_WAKE, ENERGY_WAKE_PHONE, ENERGY_WAKE_RESTED, LEVEL } from '../cards/rules';
import { recomputeStanding, weekly } from '../cards/school';
import type { World } from '../cards/types';
import { applyEffects, bond, createWorld, friendsOf, isFriend, noEffects, together } from '../cards/world';
import { Rng } from '../sim/rng';
import { SCENES } from './data';
import { available, fill, oddsOf, startScene, step, type SceneRun } from './engine';
import { seat, tableLife } from './offscreen';
import type { Place, SceneTemplate } from './types';

/** How the game talks to whoever is playing: a person at a terminal, or a bot. */
export interface Player {
  /** Pick one of `options` (returns its index). */
  choose(prompt: string, options: string[]): Promise<number>;
  say(text: string): void;
}

export interface Game {
  w: World;
  you: number;
  rng: Rng;
  /** Scene id → the last day it was dealt. */
  seen: Map<string, number>;
}

/** The chance the storyteller deals a scene, by place (otherwise it's a quiet moment). */
const SCENE_CHANCE: Record<Place, number> = { hallway: 0.6, class: 0.5, lunch: 0.85, practice: 0.6, evening: 0.5 };
/** A scene isn't dealt again for this many days. */
const SCENE_REST_DAYS = 6;

export function newGame(seed: number): Game {
  const w = createWorld({ students: 200, seed });
  return { w, you: 0, rng: new Rng(seed * 7919 + 1), seen: new Map() };
}

const first = (g: Game, id: number) => g.w.people[id].name.split(' ')[0];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Describe a group by its people, friends first: "Maya (friend), Leo and 3 others". */
function describe(g: Game, ids: number[]): string {
  const sorted = [...ids].sort((a, b) => bond(g.w, g.you, b) - bond(g.w, g.you, a));
  const tag = (id: number) => {
    const b = bond(g.w, g.you, id);
    return `${first(g, id)}${b >= LEVEL.friends ? ' (friend)' : b >= LEVEL.friendly ? ' (friendly)' : b <= LEVEL.cool ? ' (cool to you)' : ''}`;
  };
  const shown = sorted.slice(0, 3).map(tag);
  return sorted.length > 3 ? `${shown.join(', ')} and ${sorted.length - 3} more` : shown.join(', ');
}

/** Deal a scene that fits this place and these people, or null for a quiet moment. */
export function deal(g: Game, place: Place, present: number[]): SceneRun | null {
  if (!g.rng.chance(SCENE_CHANCE[place])) return null;
  const fresh = (t: SceneTemplate) => g.w.day - (g.seen.get(t.id) ?? -99) >= SCENE_REST_DAYS;
  const options = g.rng.shuffle(SCENES.filter((t) => t.places.includes(place) && fresh(t)));
  // Scenes you haven't seen yet come first.
  options.sort((a, b) => Number(g.seen.has(a.id)) - Number(g.seen.has(b.id)));
  for (const t of options) {
    const run = startScene(t, { w: g.w, you: g.you, place, present });
    if (run) {
      g.seen.set(t.id, g.w.day);
      return run;
    }
  }
  return null;
}

/** How a story reads when you hear it: {a} is who it's about, {b} the other person. */
const STORY_WORDS: Record<string, string> = {
  putdown: '{a} humiliated {b} in front of everyone.',
  leaveout: '{a} wouldn’t let {b} sit with them.',
  couple: '{a} and {b} are going out.',
  breakup: '{a} broke up with {b}.',
  rumor: 'Someone’s saying things about {a}.',
  lied: '{a} got caught lying about {b}.',
  turneddown: '{a} asked out {b} and got turned down.',
};

const pct = (n36: number) => `${Math.round((100 * n36) / 36)}%`;

/** Play a scene through, beat by beat. */
export async function playScene(g: Game, run: SceneRun, p: Player) {
  p.say(`\n  ✦ ${run.template.title}`);
  while (run.beat) {
    const beat = run.template.beats[run.beat];
    p.say(`  ${fill(beat.text, run.ctx)}`);
    const opts = available(beat, run.ctx);
    const labels = opts.map((o) => {
      const odds = oddsOf(o, run.ctx);
      const cost = o.cost ? ` (${o.cost}⚡)` : '';
      if (!odds) return `${fill(o.label, run.ctx)}${cost}`;
      const why = odds.mods.length ? `  ${odds.mods.map((m) => `${m.d > 0 ? '+' : ''}${m.d} ${m.why}`).join(', ')}` : '';
      return `${fill(o.label, run.ctx)}${cost}  [works ${pct(odds.chances.hit)} · at a cost ${pct(odds.chances.mixed)} · fails ${pct(odds.chances.miss)}]${why}`;
    });
    const i = await p.choose(`  What do you do? (⚡${g.w.people[g.you].energy})`, labels);
    const played = step(run, opts[i], g.rng);
    if (played.rolled) {
      const { dice, mod, result } = played.rolled;
      p.say(`  🎲 ${dice[0]}+${dice[1]}${mod ? (mod > 0 ? ` +${mod}` : ` ${mod}`) : ''} = ${dice[0] + dice[1] + mod}: ${result === 'hit' ? 'it works' : result === 'mixed' ? 'it works, at a cost' : 'it fails'}`);
    }
    p.say(`  ${played.text}`);
  }
}

/** A quiet moment: time with someone here, a little closer. */
function quiet(g: Game, present: number[], p: Player) {
  if (!present.length) return;
  const o = g.rng.pick(present);
  const what = g.rng.pick(['the math test', 'a video everyone’s watching', 'the cafeteria pizza', 'weekend plans', 'nothing much', 'a teacher’s weird tie']);
  p.say(`  You and ${first(g, o)} talk about ${what}.`);
  applyEffects(g.w, { ...noEffects(), bond: [{ a: g.you, b: o, d: 1 }] }, g.you, [g.you, o]);
}

async function slot(g: Game, place: Place, present: number[], p: Player) {
  together(g.w, [g.you, ...present]);
  const run = deal(g, place, present);
  if (run) await playScene(g, run, p);
  else quiet(g, present, p);
}

/** One school day for the player, with the rest of the school living its own. */
export async function playDay(g: Game, p: Player) {
  const w = g.w;
  const me = w.people[g.you];
  const dow = w.day % 7;
  for (const q of w.people) {
    q.energy = Math.min(ENERGY_MAX, q.nextWake + (friendsOf(w, q.id).length >= CHALLENGE.wellLikedFriends ? 1 : 0));
    q.nextWake = ENERGY_WAKE;
  }
  w.hangouts = [];
  if (dow < 5) {
    p.say(`\n━━ ${DAYS[dow]}, week ${Math.floor(w.day / 7) + 1} ━━  ${board(g)}`);
    // Before school: groups by the lockers.
    const groups = seat(w, 50, 4, [g.you]).filter((t) => t.length >= 2);
    const near = g.rng.shuffle(groups).sort((a, b) => score(g, b) - score(g, a)).slice(0, 3);
    const h = await p.choose('Before school, by the lockers:', [...near.map((t) => `Hang out with ${describe(g, t)}`), 'Keep to yourself']);
    await slot(g, 'hallway', near[h] ?? [], p);
    // A class: whoever's in your section.
    const period = g.rng.int(w.sections.length);
    const section = w.sections[period];
    const classmates = g.rng.shuffle([...Array(w.n).keys()].filter((q) => q !== g.you && section[q] === section[g.you])).slice(0, 4);
    p.say(`\nClass, period ${period + 1}, next to ${describe(g, classmates)}.`);
    await slot(g, 'class', classmates, p);
    // Lunch: pick a table; everyone else's tables live their own lunch.
    const tables = seat(w, Math.ceil(w.n / 7), 8, [g.you]);
    const shown = [...tables].sort((a, b) => score(g, b) - score(g, a)).slice(0, 4).concat(g.rng.shuffle([...tables]).slice(0, 1));
    const unique = [...new Set(shown)];
    const t = await p.choose('\nLunch. Where do you sit?', [...unique.map((tb) => `With ${describe(g, tb)}`), 'Alone']);
    const table = unique[t] ?? [];
    for (const tb of tables) tableLife(w, tb);
    await slot(g, 'lunch', table, p);
    // After school: your activity, a hangout someone said yes to, or home.
    const friend = w.hangouts.find(([a]) => a === g.you)?.[1];
    if (friend !== undefined) {
      p.say(`\nAfter school you hang out with ${first(g, friend)}.`);
      applyEffects(w, { ...noEffects(), bond: [{ a: g.you, b: friend, d: 2 }] }, g.you, [g.you, friend]);
    } else if (me.activity) {
      const team = g.rng.shuffle(w.people.filter((q) => q.activity === me.activity && q.id !== g.you).map((q) => q.id)).slice(0, 6);
      p.say(`\nAfter school: ${me.activity} practice.`);
      await slot(g, 'practice', team, p);
    }
    // The evening.
    const evenings = ['Homework (grades up)', 'Rest (wake with more ⚡)', 'Scroll your phone (hear gossip, wake tired)'];
    const myFriends = friendsOf(w, g.you);
    if (myFriends.length) evenings.push(`Call a friend (${myFriends.map((f) => first(g, f)).join(', ')})`);
    const e = await p.choose('\nThis evening:', evenings);
    if (e === 0) me.grades = Math.min(10, me.grades + 1);
    if (e === 1) me.nextWake = ENERGY_WAKE_RESTED;
    if (e === 2) {
      me.nextWake = ENERGY_WAKE_PHONE;
      // In the loop: a story going around that you hadn't heard.
      const going = w.stories.filter((st) => w.day - st.day <= 14 && !me.stories.has(st.id));
      if (going.length) {
        const st = g.rng.pick(going);
        me.stories.add(st.id);
        const words = STORY_WORDS[st.kind].replace('{a}', first(g, st.actor)).replace('{b}', st.target >= 0 ? first(g, st.target) : 'someone');
        p.say(`  On your phone: ${words}`);
      }
    }
    if (e === 3) await slot(g, 'evening', g.rng.shuffle(myFriends).slice(0, 2), p);
  }
  recomputeStanding(w);
  if (dow === 6) {
    weekly(w);
    p.say(`\n━━ End of week ${Math.floor(w.day / 7) + 1} ━━\n${ladder(g)}`);
  }
  w.day++;
}

/** How appealing a group is to show first: friends, then people who like you. */
function score(g: Game, ids: number[]): number {
  return ids.reduce((s, id) => s + (isFriend(g.w, g.you, id) ? 5 : 0) + bond(g.w, g.you, id) / 4, 0) + g.rng.next();
}

/** One line: where you stand. */
export function board(g: Game): string {
  const w = g.w;
  const place = 1 + [...w.rank].filter((r) => r > w.rank[g.you]).length;
  const tied = [...w.rank].filter((r) => r === w.rank[g.you]).length > 1;
  const friends = friendsOf(w, g.you).map((id) => first(g, id));
  return `You: ${tied ? 'tied ' : ''}#${place} of ${w.n} (outrank ${w.rank[g.you]}) · ⚡${w.people[g.you].energy} · grades ${w.people[g.you].grades}/10 · friends: ${friends.length ? friends.join(', ') : 'none yet'}`;
}

/** The ladder: the top five, and the people just around you. */
export function ladder(g: Game): string {
  const w = g.w;
  const order = [...w.rank.keys()].sort((a, b) => w.rank[b] - w.rank[a]);
  const at = order.indexOf(g.you);
  const line = (i: number) => `  #${i + 1} ${order[i] === g.you ? 'YOU' : w.people[order[i]].name} — outranks ${w.rank[order[i]]}`;
  const top = order.slice(0, 5).map((_, i) => line(i));
  const around = [at - 2, at - 1, at, at + 1, at + 2].filter((i) => i >= 5 && i < order.length).map(line);
  return [...top, ...(around.length ? ['  …', ...around] : [])].join('\n');
}
