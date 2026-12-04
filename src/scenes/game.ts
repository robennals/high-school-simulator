/**
 * A day of the scene game (docs/design/scenes.md): before school, a class, lunch, after school and an
 * evening. In each you pick where to be; the storyteller deals a scene that fits the people there, or a
 * quiet moment; the rest of the school lives its own day off-screen.
 */
import { CHALLENGE, ENERGY_MAX, ENERGY_WAKE, ENERGY_WAKE_PHONE, ENERGY_WAKE_RESTED, LEVEL } from '../cards/rules';
import { joinActivities } from '../cards/day';
import { recomputeStanding } from '../cards/school';
import type { World } from '../cards/types';
import { applyEffects, bond, createWorld, friendsOf, isFriend, noEffects, outranks, together } from '../cards/world';
import { Rng } from '../sim/rng';
import { ABILITIES, type Ability, type Interest } from '../sim/content';
import { SCENES } from './data';
import { available, fill, oddsOf, startScene, step, type SceneRun } from './engine';
import type { Rolled } from './roll';
import { CROWD, activityName, backers, belongings, crowds, letsIn, placeInCrowd, recordLunch, splitOff, takeNews, weekWith } from './crowds';
import { lunchTables, practice, seat, sunday, tableLife, usualTables } from './offscreen';
import { MOVES, type Mod, type Place, type SceneTemplate } from './types';
import { shortName } from './names';
import { chemistry, chemistryTable, inCommon } from './chemistry';
import { knowOldFriends, newDiscovery, profile, skillNote, spendDay, type Discovery } from './knowing';
import { helpScene, helpers, tryoutScene, tryouts } from './actions';

/** What kind of line the game is saying, so each front end can show it its own way. */
export type SayKind = 'day' | 'place' | 'title' | 'text' | 'roll' | 'learned' | 'note' | 'week' | 'ladder' | 'news';

/** One thing you could pick: a plain label, or a scene option with its move, cost and odds. */
export interface Choice {
  label: string;
  /** The move's name ("Stand up"), for scene options. */
  move?: string;
  cost?: number;
  /** Chances in 36ths, the total modifier, and every printed reason. */
  odds?: { hit: number; mixed: number; miss: number; mod: number; mods: Mod[] };
}

/** How the game talks to whoever is playing: a person at a terminal, in a browser, or a bot. */
export interface Player {
  /** Pick one of `options` (returns its index). */
  choose(prompt: string, options: Choice[]): Promise<number>;
  say(text: string, kind?: SayKind, roll?: Rolled): void;
}

const plain = (labels: string[]): Choice[] => labels.map((label) => ({ label }));

export interface Game {
  w: World;
  you: number;
  rng: Rng;
  /** Scene id → the last day it was dealt. */
  seen: Map<string, number>;
  /** Yesterday's standings, to say what changed. */
  last?: { over: Set<number>; under: Set<number>; place: number };
  /** What you've found out about your chemistry with people, by spending time with them. */
  found: Discovery;
}

/** The chance the storyteller deals a scene, by place (otherwise it's a quiet moment). */
const SCENE_CHANCE: Record<Place, number> = { hallway: 0.6, class: 0.5, lunch: 0.85, practice: 0.6, evening: 0.5 };
/** A scene isn't dealt again for this many days. */
const SCENE_REST_DAYS = 6;

/** Who you are, chosen on the start screen. */
export interface Profile {
  name: string;
  gender: 'boy' | 'girl';
  /** Your two strengths: 4 points each; the other abilities get 1. */
  strengths: [Ability, Ability];
  /** Up to three interests. */
  interests: Interest[];
}

export function newGame(seed: number, you?: Profile): Game {
  const w = createWorld({ students: 200, seed });
  joinActivities(w);
  if (you) {
    const me = w.people[0];
    me.name = you.name;
    me.gender = you.gender;
    for (const a of ABILITIES) me.abilities[a] = you.strengths.includes(a) ? 4 : 1;
    me.interests = new Map(you.interests.map((i) => [i, 1]));
    // You pick your own team, by trying out.
    me.activity = null;
  }
  uniqueNames(w);
  // Chemistry is worked out now, at the start of the year (old friends already click).
  chemistryTable(w);
  const found = newDiscovery();
  knowOldFriends(w, found, 0);
  return { w, you: 0, rng: new Rng(seed * 7919 + 1), seen: new Map(), found };
}

/** Give anyone who shares a full name with someone else a different last name, so no two students are named the same. */
function uniqueNames(w: World) {
  const taken = new Set<string>();
  const lasts = w.people.map((p) => p.name.split(' ')[1]);
  for (const p of w.people) {
    let name = p.name;
    for (let i = 0; taken.has(name); i++) name = `${p.name.split(' ')[0]} ${lasts[(p.id * 7 + i) % lasts.length]}`;
    p.name = name;
    taken.add(name);
  }
}

/** A name to show, told apart from anyone with the same first name. */
export const first = (g: Game, id: number) => shortName(g.w, id);
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** How you feel about someone, as a tag: "Maya (friend)". */
function tagged(g: Game, id: number): string {
  const b = bond(g.w, g.you, id);
  const how = b >= LEVEL.friends ? 'friend' : b >= LEVEL.friendly ? 'friendly' : b <= LEVEL.cool ? 'cool to you' : '';
  return `${first(g, id)} (${how ? `${how}, ` : ''}${profile(g.w, g.found, g.you, id)})`;
}

/** Names only, the people you know first: "Maya (friend), Leo and 3 more". */
function names(g: Game, ids: number[]): string {
  const sorted = [...ids].sort((a, b) => bond(g.w, g.you, b) - bond(g.w, g.you, a));
  const shown = sorted.slice(0, 3).map((id) => tagged(g, id));
  return sorted.length > 3 ? `${shown.join(', ')} and ${sorted.length - 3} more` : shown.join(', ');
}

/**
 * Describe a group by what you'd notice walking up to it: who they are, how they dress, what they have in
 * common, how high up they are, whether they're a tight crowd, whether anyone looks open to you, and who you
 * already know there.
 */
function describe(g: Game, ids: number[]): string {
  const w = g.w;
  const crowd = crowdName(g, ids);
  const ppl = ids.map((id) => w.people[id]);
  const girls = ppl.filter((q) => q.gender === 'girl').length;
  const who = girls === ppl.length ? 'girls' : girls === 0 ? 'boys' : 'kids';
  const looks = ppl.map((q) => q.look);
  const look = looks.find((l) => looks.filter((x) => x === l).length * 2 > looks.length);
  const acts = ppl.map((q) => q.activity).filter((a): a is string => !!a);
  const act = acts.find((a) => acts.filter((x) => x === a).length * 2 > ppl.length);
  // How this group stands among all the lunch tables, by its members' average place on the ladder.
  const avg = (xs: number[]) => xs.reduce((t, id) => t + place(g, id), 0) / xs.length;
  const all = [...crowds(w).members.values()].map(avg).sort((x, y) => x - y);
  const mine = avg(ids);
  const better = all.filter((x) => x < mine).length;
  const status = all.length && better < 3 ? 'one of the most popular crowds' : all.length && better >= (2 * all.length) / 3 ? 'low-key, nobody you’ve heard of' : '';
  const pairs = ids.flatMap((a, i) => ids.slice(i + 1).map((b) => [a, b] as const));
  const tight = pairs.length > 0 && pairs.every(([a, b]) => bond(w, a, b) >= LEVEL.friends);
  // Body language: an outgoing, warm kid looks up and makes room; an edgy, status-hungry one sizes you up.
  const opener = ids.find((id) => w.people[id].personality.E === 1 && w.people[id].personality.A === 1);
  const closer = ids.find((id) => w.people[id].personality.A === -1 && w.people[id].personality.statusDrive === 2);
  const known = ids.filter((id) => bond(w, g.you, id) >= LEVEL.acquaintances);
  const oldSchool = ids.filter((id) => w.people[id].feeder === w.people[g.you].feeder).length;
  return [
    crowd,
    `${ids.length} ${look && look !== 'plain' ? `${look} ` : ''}${who}${act ? ` from ${act}` : ''}`,
    status,
    tight ? 'a tight crowd: all friends with each other' : '',
    opener !== undefined ? `${first(g, opener)} looks up and smiles` : closer !== undefined ? `${first(g, closer)} sizes you up` : '',
    known.length ? `you know ${known.map((id) => tagged(g, id)).join(', ')}` : oldSchool ? `${oldSchool} from your old school` : 'all strangers',
  ]
    .filter(Boolean)
    .join(' · ');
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
  p.say(run.template.title, 'title');
  while (run.beat) {
    const beat = run.template.beats[run.beat];
    p.say(fill(beat.text, run.ctx), 'text');
    const opts = available(beat, run.ctx);
    const choices: Choice[] = opts.map((o) => {
      const odds = oddsOf(o, run.ctx);
      return {
        label: fill(o.label, run.ctx),
        move: MOVES[o.move].name,
        cost: o.cost,
        odds: odds ? { ...odds.chances, mod: odds.mod, mods: odds.mods } : undefined,
      };
    });
    const i = await p.choose('What do you do?', choices);
    const played = step(run, opts[i], g.rng);
    if (played.rolled) {
      const { dice, mod, result } = played.rolled;
      p.say(`${dice[0]}+${dice[1]}${mod ? (mod > 0 ? ` +${mod}` : ` ${mod}`) : ''} = ${dice[0] + dice[1] + mod}: ${result === 'hit' ? 'it works' : result === 'mixed' ? 'it works, at a cost' : 'it fails'}`, 'roll', played.rolled);
    }
    p.say(played.text, 'text');
  }
}

/** A quiet moment: time with someone here, closer if you click (and nowhere if you really don't). */
function quiet(g: Game, present: number[], p: Player) {
  if (!present.length) return;
  const o = g.rng.pick(present);
  const chem = chemistry(g.w, g.you, o);
  const shared = inCommon(g.w, g.you, o);
  const what = shared && g.rng.chance(0.6) ? shared : g.rng.pick(['the math test', 'a video everyone’s watching', 'the cafeteria pizza', 'weekend plans', 'nothing much', 'a teacher’s weird tie']);
  p.say(`You and ${first(g, o)} talk about ${what}.${chem <= -1 ? ' It doesn’t really go anywhere.' : ''}`, 'text');
  if (chem >= 0) applyEffects(g.w, { ...noEffects(), bond: [{ a: g.you, b: o, d: 1 }] }, g.you, [g.you, o]);
}

/** Spend the day with these people: you find out a little more about each of them. */
function getToKnow(g: Game, present: number[], p: Player) {
  for (const o of present) for (const line of spendDay(g.w, g.found, g.you, o, g.rng)) p.say(line, 'learned');
}

async function slot(g: Game, place: Place, present: number[], p: Player) {
  together(g.w, [g.you, ...present]);
  getToKnow(g, present, p);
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
    p.say(`${DAYS[dow]}, week ${Math.floor(w.day / 7) + 1}`, 'day');
    const changed = changes(g);
    if (changed) p.say(changed, 'note');
    // Before school: groups by the lockers.
    const groups = seat(w, 50, 4, [g.you]).filter((t) => t.length >= 2);
    const near = g.rng.shuffle(groups).sort((a, b) => score(g, b) - score(g, a)).slice(0, 3);
    const h = await p.choose('Before school, by the lockers:', plain([...near.map((t) => `Hang out with ${describe(g, t)}`), 'Keep to yourself']));
    await slot(g, 'hallway', near[h] ?? [], p);
    // A class: whoever's in your section.
    const period = g.rng.int(w.sections.length);
    const section = w.sections[period];
    const classmates = g.rng.shuffle([...Array(w.n).keys()].filter((q) => q !== g.you && section[q] === section[g.you])).slice(0, 4);
    p.say(`Class, period ${period + 1}, next to ${names(g, classmates)}.`, 'place');
    await slot(g, 'class', classmates, p);
    // Lunch: pick a table; everyone else's tables live their own lunch.
    const tables = seat(w, lunchTables(w), 8, [g.you], usualTables(w));
    const c = crowds(w);
    const tableNo = (tb: number[]) => usualTables(w)[tb[0]];
    // Your crowd's table first, then the tables you'd most like, then one at random.
    const mine = tables.filter((tb) => tableNo(tb) === c.of[g.you]);
    const ranked = [...tables].sort((a, b) => score(g, b) - score(g, a));
    const shown = [...new Set([...mine, ...ranked.slice(0, 4), ...g.rng.shuffle([...tables]).slice(0, 1)])];
    // You can always pull up a chair, unless a crowd's leader keeps you out.
    const open = shown.filter((tb) => letsIn(w, c, tableNo(tb), g.you));
    for (const tb of shown.filter((x) => !open.includes(x))) p.say(`${crowdName(g, tb)} has no room for you: ${first(g, c.leader.get(tableNo(tb))!)} is cool to you.`, 'note');
    // Starting your own crowd (crowd rule 7): when at least two friends would come with you.
    const followers = backers(w, c, g.you);
    const found = followers.length >= CROWD.splitBackers ? `Start your own table with ${followers.map((f) => first(g, f)).join(', ')} (their crowds’ leaders will take it badly)` : null;
    const t = await p.choose('Lunch. Where do you sit?', plain([...open.map((tb) => `With ${describe(g, tb)}`), ...(found ? [found] : []), 'Alone']));
    let table = open[t] ?? [];
    if (found && t === open.length) {
      // Everyone moves to the new table today: take them out of wherever they were sitting.
      for (const tb of tables) for (const f of followers) if (tb.includes(f)) tb.splice(tb.indexOf(f), 1);
      splitOff(w, g.you, followers, lunchTables(w));
      table = [...followers];
      tables.push(table);
      p.say(`You take an empty table by the windows. ${followers.map((f) => first(g, f)).join(' and ')} bring their trays over. It’s yours now.`, 'text');
    }
    usualTables(w)[g.you] = table.length ? usualTables(w)[table[0]] : -1;
    for (const tb of tables) tableLife(w, tb === table ? [...tb, g.you] : tb, g.you);
    recordLunch(w);
    await slot(g, 'lunch', table, p);
    // After school: your activity, a hangout someone said yes to, or home.
    const friend = w.hangouts.find(([a]) => a === g.you)?.[1];
    if (friend !== undefined) {
      p.say(`After school you hang out with ${first(g, friend)}.`, 'place');
      applyEffects(w, { ...noEffects(), bond: [{ a: g.you, b: friend, d: 2 }] }, g.you, [g.you, friend]);
    }
    // Teams practice Monday to Thursday (you skip yours if you're hanging out).
    if (dow < 4) {
      const team = practice(w, friend === undefined ? g.you : -1);
      if (friend === undefined && me.activity) {
        p.say(`After school: ${activityName(me.activity)} practice, with ${names(g, team)}.`, 'place');
        await slot(g, 'practice', team, p);
      }
    }
    // The evening.
    // The evening: one thing, from a list that grows as you get to know people and get better at things.
    const myFriends = friendsOf(w, g.you);
    const evenings: { label: string; run: () => Promise<void> | void }[] = [
      { label: 'Homework (grades up)', run: () => void (me.grades = Math.min(10, me.grades + 1)) },
      { label: 'Rest (wake with more ⚡)', run: () => void (me.nextWake = ENERGY_WAKE_RESTED) },
      {
        label: 'Scroll your phone (hear gossip, wake tired)',
        run: () => {
          me.nextWake = ENERGY_WAKE_PHONE;
          // In the loop: a story going around that you hadn't heard.
          const going = w.stories.filter((st) => w.day - st.day <= 14 && !me.stories.has(st.id));
          if (!going.length) return;
          const st = g.rng.pick(going);
          me.stories.add(st.id);
          p.say(`On your phone: ${STORY_WORDS[st.kind].replace('{a}', first(g, st.actor)).replace('{b}', st.target >= 0 ? first(g, st.target) : 'someone')}`, 'note');
        },
      },
    ];
    if (myFriends.length) evenings.push({ label: `Call a friend (${myFriends.map((f) => first(g, f)).join(', ')})`, run: () => slot(g, 'evening', g.rng.shuffle(myFriends).slice(0, 2), p) });
    // Ask someone for help with what you think they're good at; how likely they are to say yes depends on how close you are.
    for (const h of helpers(w, g.found, g.you).slice(0, 3))
      evenings.push({
        label: `Ask ${tagged(g, h.id)} for help with ${skillNote(w, g.found, h.id)}`,
        run: async () => {
          getToKnow(g, [h.id], p);
          await playScene(g, startScene(helpScene(w, g.you, h.id, h.ability), { w, you: g.you, place: 'evening', present: [h.id] })!, p);
        },
      });
    // Try out for a team, once you're good enough at what it needs.
    for (const a of tryouts(w, g.you))
      evenings.push({ label: `${a.tryout ? 'Try out for' : 'Sign up for'} ${a.name}`, run: () => playScene(g, startScene(tryoutScene(a.id), { w, you: g.you, place: 'evening', present: [] })!, p) });
    const e = await p.choose('This evening:', plain(evenings.map((x) => x.label)));
    await evenings[e].run();
  }
  recomputeStanding(w);
  if (dow === 6) {
    // Loyalty (crowd rule 8): say so if your main crowd's leader noticed you drifting.
    const before = crowds(w);
    const lead = before.leader.get(before.of[g.you]);
    const away = w.day >= 7 && lead !== undefined && lead !== g.you && weekWith(w, g.you, before.of[g.you]) < CROWD.loyalDays;
    sunday(w, [g.you]);
    p.say(`End of week ${Math.floor(w.day / 7) + 1}`, 'week');
    if (away) p.say(`${first(g, lead!)} noticed you weren’t at the table much this week (${first(g, lead!)}’s Bond with you −1).`, 'note');
    p.say(ladder(g), 'ladder');
    for (const line of takeNews(w)) p.say(line, 'news');
  }
  w.day++;
}

export { activityName };

/** The crowd that usually sits with these people: "Ethan's crowd", "your crowd", or nothing for a loose group. */
function crowdName(g: Game, ids: number[]): string {
  const c = crowds(g.w);
  const counts = new Map<number, number>();
  for (const id of ids) if (c.of[id] >= 0) counts.set(c.of[id], (counts.get(c.of[id]) ?? 0) + 1);
  const [t, n] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? [-1, 0];
  if (t < 0 || n * 2 < ids.length) return '';
  if (t === c.of[g.you]) return c.leader.get(t) === g.you ? 'your crowd (you lead it)' : 'your crowd';
  return `${first(g, c.leader.get(t)!)}’s crowd`;
}

/** How appealing a group is to show first: friends, then people who like you. */
function score(g: Game, ids: number[]): number {
  return ids.reduce((s, id) => s + (isFriend(g.w, g.you, id) ? 5 : 0) + bond(g.w, g.you, id) / 4, 0) + g.rng.next();
}

/** A place on the ladder: the lowest place among everyone tied with them (outranking nobody is last). */
export function place(g: Game, id = g.you): number {
  return [...g.w.rank].filter((r) => r >= g.w.rank[id]).length;
}

/** One line: where you stand. */
export function board(g: Game): string {
  const w = g.w;
  const tied = [...w.rank].filter((r) => r === w.rank[g.you]).length - 1;
  const friends = friendsOf(w, g.you).map((id) => first(g, id));
  const c = crowds(w);
  const inCrowd = placeInCrowd(w, c, g.you);
  const groups = belongings(w, g.you).map((b) => {
    const name = b.kind === 'team' ? activityName(String(b.key)) : b.leader === g.you ? 'your own crowd' : `${first(g, b.leader)}’s crowd${b.main ? '' : ' some days'}`;
    const where = b.main && inCrowd && b.leader !== g.you ? `, outranking ${inCrowd.outrank} of ${inCrowd.of}` : b.kind === 'team' && b.leader === g.you ? ', you lead it' : '';
    return `${name} (${b.strength === 'edge' ? 'on the edge' : b.strength}${where})`;
  });
  const crowd = groups.length ? groups.join(' + ') : 'no group yet';
  return `You: #${place(g)} of ${w.n}${tied ? ` (tied with ${tied})` : ''}, outrank ${w.rank[g.you]} · ${crowd} · ⚡${w.people[g.you].energy} · grades ${w.people[g.you].grades}/10 · friends: ${friends.length ? friends.join(', ') : 'none yet'}`;
}

/** Who you outrank, and who outranks you, face to face. */
function standings(g: Game): { over: Set<number>; under: Set<number> } {
  const over = new Set<number>();
  const under = new Set<number>();
  for (let o = 0; o < g.w.n; o++) {
    if (outranks(g.w, g.you, o)) over.add(o);
    if (outranks(g.w, o, g.you)) under.add(o);
  }
  return { over, under };
}

/** What changed since yesterday, and why your place moved. */
function changes(g: Game): string {
  const now = standings(g);
  const was = g.last;
  g.last = { ...now, place: place(g) };
  if (!was) return '';
  const added = (a: Set<number>, b: Set<number>) => [...a].filter((x) => !b.has(x)).map((x) => first(g, x));
  const lines = [
    added(now.over, was.over).length ? `you now outrank ${added(now.over, was.over).join(', ')}` : '',
    added(was.over, now.over).length ? `you no longer outrank ${added(was.over, now.over).join(', ')}` : '',
    added(now.under, was.under).length ? `${added(now.under, was.under).join(', ')} now outrank you` : '',
    added(was.under, now.under).length ? `${added(was.under, now.under).join(', ')} no longer outrank you` : '',
  ].filter(Boolean);
  const moved = g.last.place - was.place;
  if (moved && !lines.length) lines.push(moved > 0 ? 'others climbed past you' : 'people above you slipped');
  return moved || lines.length ? `Since yesterday: ${moved ? `${moved < 0 ? 'up' : 'down'} ${Math.abs(moved)} places · ` : ''}${lines.join('; ')}` : '';
}

/** The ladder: the top five, and the people just around you. */
export function ladder(g: Game): string {
  const w = g.w;
  const order = [...w.rank.keys()].sort((a, b) => w.rank[b] - w.rank[a]);
  const at = order.indexOf(g.you);
  const line = (i: number) => `  #${place(g, order[i])} ${order[i] === g.you ? 'YOU' : w.people[order[i]].name} — outranks ${w.rank[order[i]]}`;
  const top = order.slice(0, 5).map((_, i) => line(i));
  const around = [at - 2, at - 1, at, at + 1, at + 2].filter((i) => i >= 5 && i < order.length).map(line);
  return [...top, ...(around.length ? ['  …', ...around] : [])].join('\n');
}
