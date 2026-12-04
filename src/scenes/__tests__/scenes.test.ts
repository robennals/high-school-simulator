import { describe, expect, it } from 'vitest';
import { bond, createWorld } from '../../cards/world';
import { Rng } from '../../sim/rng';
import { SCENES } from '../data';
import { available, fill, oddsOf, startScene, step, type SceneRun } from '../engine';
import { chances } from '../roll';
import { chemistry, inCommon } from '../chemistry';
import { chemistrySign, goodAt, newDiscovery, profile, spendDay } from '../knowing';
import { helpScene, helpers, tryoutScene, tryouts } from '../actions';
import { backers, belongings, contestWon, crowdPull, crowds, letsIn, loyalty, recordLunch, side, splitOff, strengthIn, usualTables, weekWith } from '../crowds';
import { newGame, playDay } from '../game';
import type { Place, SceneTemplate } from '../types';

const MOVES = new Set(['approach', 'help', 'ask', 'assert', 'standup', 'include', 'exclude', 'openup', 'listen', 'invite', 'gossip', 'laughoff', 'goalong', 'joke', 'withdraw']);

/** Try random groups of people (always mixing in some of the player's friends) until the scene can be cast. */
function castSomewhere(t: SceneTemplate, seed: number): SceneRun | null {
  const w = createWorld({ students: 200, seed });
  for (let i = 0; i < w.n; i++) w.rank[i] = w.rng.int(40);
  const rng = new Rng(seed);
  // Give the player three friends, so scenes about friends can be cast.
  for (const f of [1, 2, 3]) w.bond[f] = w.bond[f * w.n] = 9;
  const friends = [1, 2, 3];
  for (let tries = 0; tries < 400; tries++) {
    const pool = rng.shuffle([...Array(w.n).keys()].filter((p) => p !== 0));
    const present = [...new Set([...(tries % 2 ? rng.shuffle(friends).slice(0, 2) : []), ...pool.slice(0, 2 + rng.int(6))])];
    // A crowd: the player, the people here, and two crowd-mates who aren't here, at table 0 all week.
    const lunch = usualTables(w);
    lunch.fill(-1);
    for (const p of [0, ...present, ...pool.slice(10, 12)]) lunch[p] = 0;
    for (let d = 0; d < 5; d++) recordLunch(w);
    for (const place of t.places) {
      const run = startScene(t, { w, you: 0, place, present });
      if (run) return run;
    }
  }
  return null;
}

describe('scenes', () => {
  it('has the moves, beats and outcomes every scene needs', () => {
    expect(SCENES.length).toBeGreaterThanOrEqual(3);
    const ids = new Set<string>();
    for (const t of SCENES) {
      expect(ids.has(t.id), `duplicate id ${t.id}`).toBe(false);
      ids.add(t.id);
      expect(t.beats[t.start], `${t.id}: start beat`).toBeDefined();
      expect(t.teaches.length, `${t.id}: teaches`).toBeGreaterThan(10);
      for (const [name, beat] of Object.entries(t.beats)) {
        expect(beat.options.length, `${t.id}.${name}: 2–4 options`).toBeGreaterThanOrEqual(2);
        expect(beat.options.length, `${t.id}.${name}: 2–4 options`).toBeLessThanOrEqual(4);
        expect(beat.options.some((o) => !o.cost && !o.when), `${t.id}.${name}: one option anyone can always pick`).toBe(true);
        for (const o of beat.options) {
          expect(MOVES.has(o.move), `${t.id}.${name}: move ${o.move}`).toBe(true);
          if (o.roll) {
            expect(o.mixed && o.miss, `${t.id}.${name} "${o.label}": a rolled option needs all three outcomes`).toBeTruthy();
          } else expect(o.mixed ?? o.miss, `${t.id}.${name} "${o.label}": no roll, so only hit`).toBeUndefined();
          for (const out of [o.hit, o.mixed, o.miss]) if (out?.next) expect(t.beats[out.next], `${t.id}: beat ${out.next}`).toBeDefined();
        }
      }
    }
  });

  it('can cast every scene, and every line fills in with the cast', () => {
    for (const t of SCENES) {
      const run = castSomewhere(t, 7);
      expect(run, `${t.id} never cast`).not.toBeNull();
      for (const [name, beat] of Object.entries(t.beats)) {
        expect(() => fill(beat.text, run!.ctx), `${t.id}.${name}`).not.toThrow();
        for (const o of beat.options) {
          fill(o.label, run!.ctx);
          for (const out of [o.hit, o.mixed, o.miss]) if (out) expect(() => fill(out.text, run!.ctx), `${t.id}.${name} "${o.label}"`).not.toThrow();
        }
      }
    }
  });

  it('plays every path of every scene to the end without errors', () => {
    for (const t of SCENES) {
      for (const result of ['hit', 'mixed', 'miss'] as const)
        for (let first = 0; first < t.beats[t.start].options.length; first++) {
          const run = castSomewhere(t, 11)!;
          run.ctx.w.people[0].energy = 12;
          const rng = new Rng(3);
          let o = t.beats[t.start].options[first];
          for (let guard = 0; run.beat && guard < 10; guard++) {
            step(run, o, rng, result);
            if (!run.beat) break;
            run.ctx.w.people[0].energy = 12;
            const next = available(t.beats[run.beat], run.ctx);
            expect(next.length, `${t.id}.${run.beat}: nothing to pick`).toBeGreaterThan(0);
            o = next[first % next.length];
          }
          expect(run.beat, `${t.id}: never ends`).toBeNull();
        }
    }
  });

  it('prints odds with their reasons', () => {
    const t = SCENES.find((s) => s.id === 'outfit-jab')!;
    const run = castSomewhere(t, 7)!;
    const fire = t.beats.jab.options.find((o) => o.label === 'Fire back')!;
    const odds = oddsOf(fire, run.ctx)!;
    expect(odds.chances.hit + odds.chances.mixed + odds.chances.miss).toBe(36);
    for (const m of odds.mods) expect(m.why.length).toBeGreaterThan(3);
  });

  it('rolls 2d6: a hit on 10+, mixed on 7–9', () => {
    expect(chances(0)).toEqual({ hit: 6, mixed: 15, miss: 15 });
    expect(chances(3)).toEqual({ hit: 21, mixed: 12, miss: 3 });
  });

  it('keeps places to the ones the day has', () => {
    const places: Place[] = ['hallway', 'class', 'lunch', 'practice', 'evening'];
    for (const t of SCENES) for (const p of t.places) expect(places).toContain(p);
  });

  it('plays a whole week with a bot, scenes and all', async () => {
    const g = newGame(5);
    const rng = new Rng(1);
    const said: { text: string; kind?: string }[] = [];
    const bot = { say: (text: string, kind?: string) => void said.push({ text, kind }), choose: async (_: string, options: unknown[]) => rng.int(options.length) };
    for (let d = 0; d < 7; d++) await playDay(g, bot);
    expect(g.w.day).toBe(7);
    expect(said.some((s) => s.kind === 'title')).toBe(true); // at least one scene
    expect(said.some((s) => s.kind === 'week' && s.text === 'End of week 1')).toBe(true);
  });
});

describe('crowds', () => {
  /** A school where 0–4 sit at table 2 and 5–7 at table 3, every day this week. */
  function school() {
    const w = createWorld({ students: 20, seed: 4 });
    w.bond.fill(0);
    w.met.fill(1); // they've all met: no first impressions
    const lunch = usualTables(w);
    lunch.fill(-1);
    for (const p of [0, 1, 2, 3, 4]) lunch[p] = 2;
    for (const p of [5, 6, 7]) lunch[p] = 3;
    for (let d = 0; d < 5; d++) recordLunch(w);
    return w;
  }
  const like = (w: ReturnType<typeof school>, a: number, b: number, v: number) => (w.bond[a * w.n + b] = w.bond[b * w.n + a] = v);

  it('makes a crowd of whoever usually sits together, led by who they give way to most', () => {
    const w = school();
    for (const p of [0, 2, 3, 4]) w.deference[p * w.n + 1] = 4;
    const c = crowds(w);
    expect(c.members.get(2)).toEqual([0, 1, 2, 3, 4]);
    expect(c.leader.get(2)).toBe(1);
    expect(c.of[9]).toBe(-1);
  });

  it('keeps the leader until someone the crowd backs beats them in front of it', () => {
    const w = school();
    for (const p of [0, 2, 3, 4]) w.deference[p * w.n + 1] = 4;
    crowds(w);
    contestWon(w, 2, 1, [0, 1, 2, 3, 4]); // the crowd still gives way to 1 more
    expect(crowds(w).leader.get(2)).toBe(1);
    for (const p of [0, 1, 3, 4]) w.deference[p * w.n + 2] = 5;
    contestWon(w, 2, 1, [1, 2]); // not in front of the crowd
    expect(crowds(w).leader.get(2)).toBe(1);
    contestWon(w, 2, 1, [0, 1, 2, 3, 4]);
    expect(crowds(w).leader.get(2)).toBe(2);
  });

  it('lets a leader keep out someone they dislike', () => {
    const w = school();
    for (const p of [0, 2, 3, 4]) w.deference[p * w.n + 1] = 4;
    const c = crowds(w);
    expect(letsIn(w, c, 2, 9)).toBe(true);
    like(w, 1, 9, -2);
    expect(letsIn(w, c, 2, 9)).toBe(false);
    expect(letsIn(w, c, 2, 0)).toBe(true); // members always have a seat
  });

  it('has a crowd back its own against outsiders, and friends back friends first', () => {
    const w = school();
    const c = crowds(w);
    const mate = 2;
    expect(side(w, c, mate, 0, 5)).toBe(1); // crowd-mate 0 against outsider 5
    like(w, mate, 5, 8);
    expect(side(w, c, mate, 0, 5)).toBe(-1); // but 5 is their friend
  });

  it('rubs a crowd’s reputation off on its members, one step a week', () => {
    const w = school();
    for (const p of [0, 2, 3, 4]) w.deference[p * w.n + 1] = 4;
    w.deference[9 * w.n + 1] = 5; // an outsider looks up to the leader
    crowdPull(w);
    expect(w.deference[9 * w.n + 0]).toBe(3);
    expect(w.deference[9 * w.n + 5]).toBe(2); // not in that crowd
  });

  it('lets you split off with friends who aren’t close to the leader, and lead the new crowd', () => {
    const w = school();
    for (const p of [0, 2, 3, 4]) w.deference[p * w.n + 1] = 4;
    like(w, 0, 3, 8);
    like(w, 0, 4, 8);
    like(w, 1, 4, 5); // 4 is Friendly with the leader: stays
    expect(backers(w, crowds(w), 0)).toEqual([3]);
    like(w, 1, 4, 1);
    expect(backers(w, crowds(w), 0)).toEqual([3, 4]);
    expect(splitOff(w, 0, [3, 4], 6)).toBe(true);
    const c = crowds(w);
    expect(c.members.get(c.of[0])).toEqual([0, 3, 4]);
    expect(c.leader.get(c.of[0])).toBe(0);
    expect(bond(w, 1, 0)).toBe(-2);
  });

  it('lets you belong to a crowd and a team, each as core, regular or on the edge', () => {
    const w = school();
    for (const p of [0, 5, 6, 7, 8]) w.people[p].activity = 'robotics';
    for (let p = 1; p < w.n; p++) if (![5, 6, 7, 8].includes(p)) w.people[p].activity = null;
    like(w, 0, 1, 8);
    like(w, 0, 2, 8); // two Friends in the crowd: core
    like(w, 0, 5, 4);
    like(w, 0, 6, 4); // two people on the team like you: regular
    const groups = belongings(w, 0);
    expect(groups.map((b) => [b.kind, b.strength])).toEqual([['crowd', 'core'], ['team', 'regular']]);
    expect(strengthIn(w, 0, [0, 7, 8])).toBe('edge');
  });

  it('has a team back its own against outsiders, like a crowd', () => {
    const w = school();
    const watcher = 9;
    for (const p of [5, watcher]) w.people[p].activity = 'band';
    w.people[0].activity = null;
    const c = crowds(w);
    expect(side(w, c, watcher, 5, 0)).toBe(1); // they and 5 are in band together; 0 isn't
  });

  it('lets you start a crowd with friends from other crowds who aren’t close to their own leader', () => {
    const w = school();
    for (const p of [0, 2, 3, 4]) w.deference[p * w.n + 1] = 4; // 1 leads table 2
    for (const p of [5, 7]) w.deference[p * w.n + 6] = 4; // 6 leads table 3
    like(w, 0, 3, 8); // a friend in your crowd
    like(w, 0, 5, 8); // a friend in another crowd
    like(w, 5, 6, 5); // ...who is close to their leader: stays
    expect(backers(w, crowds(w), 0)).toEqual([3]);
    like(w, 5, 6, 1);
    expect(backers(w, crowds(w), 0)).toEqual([3, 5]);
    expect(splitOff(w, 0, [3, 5], 6)).toBe(true);
    const c = crowds(w);
    expect(c.members.get(c.of[0])).toEqual([0, 3, 5]);
    expect(bond(w, 6, 5)).toBe(-1); // 5's old leader takes it badly
  });

  it('makes a leader like you less when you drift from your main crowd', () => {
    const w = school();
    for (const p of [0, 2, 3, 4]) w.deference[p * w.n + 1] = 4;
    crowds(w);
    // This week 0 sat with crowd 3 on three days: still crowd 2 by the last 10, but away.
    usualTables(w)[0] = 3;
    for (let d = 0; d < 3; d++) recordLunch(w);
    expect(crowds(w).of[0]).toBe(2);
    expect(weekWith(w, 0, 2)).toBe(2);
    w.day = 13; // week 2
    loyalty(w);
    expect(bond(w, 1, 0)).toBe(-1);
    expect(bond(w, 1, 2)).toBe(0); // 2 was there all week
  });
});

describe('chemistry', () => {
  it('is fixed, mutual and between −3 and 3, and higher for people who share interests', () => {
    const w = createWorld({ students: 120, seed: 9 });
    let shared = 0;
    let sharedN = 0;
    let none = 0;
    let noneN = 0;
    for (let a = 0; a < w.n; a++)
      for (let b = a + 1; b < w.n; b++) {
        const v = chemistry(w, a, b);
        expect(v).toBe(chemistry(w, b, a));
        expect(v).toBeGreaterThanOrEqual(-3);
        expect(v).toBeLessThanOrEqual(3);
        if (inCommon(w, a, b)) [shared, sharedN] = [shared + v, sharedN + 1];
        else [none, noneN] = [none + v, noneN + 1];
      }
    expect(shared / sharedN).toBeGreaterThan(none / noneN + 0.5);
  });

  it('is found out by spending days together: unknown, then a guess, then for sure', () => {
    const w = createWorld({ students: 20, seed: 2 });
    const found = newDiscovery();
    const rng = new Rng(1);
    expect(chemistrySign(w, found, 0, 5)).toBe('?');
    spendDay(w, found, 0, 5, rng);
    expect(chemistrySign(w, found, 0, 5).endsWith('?')).toBe(true);
    expect(Math.abs(found.chemGuess.get(5)! - chemistry(w, 0, 5))).toBeLessThanOrEqual(1);
    spendDay(w, found, 0, 5, rng); // the same day counts once
    expect(found.days.get(5)).toBe(1);
    for (const day of [1, 2]) {
      w.day = day;
      spendDay(w, found, 0, 5, rng);
    }
    expect(chemistrySign(w, found, 0, 5).endsWith('?')).toBe(false);
  });
});

describe('getting to know people', () => {
  it('shows ? for someone you have never spent time with', () => {
    const w = createWorld({ students: 20, seed: 2 });
    expect(profile(w, newDiscovery(), 0, 7)).toBe('?');
  });
});

describe('asking for help and trying out', () => {
  it('lets you ask someone you know is good at something, and makes you better at it if they help', () => {
    const w = createWorld({ students: 30, seed: 4 });
    const found = newDiscovery();
    const helper = 5;
    const ability = goodAt(w, helper);
    w.people[helper].abilities[ability] = 5;
    w.people[0].abilities[ability] = 1;
    w.bond[helper] = w.bond[helper * w.n] = 8; // friends
    for (const day of [0, 1, 2, 3]) {
      w.day = day;
      spendDay(w, found, 0, helper, new Rng(day));
    }
    expect(helpers(w, found, 0).map((h) => [h.id, h.ability])).toContainEqual([helper, ability]);
    const run = startScene(helpScene(w, 0, helper, ability), { w, you: 0, place: 'evening', present: [helper] })!;
    const ask = run.template.beats.ask.options[0];
    expect(oddsOf(ask, run.ctx)!.mods.map((m) => m.why)).toEqual(expect.arrayContaining([expect.stringContaining('friend'), 'they’re great at it']));
    step(run, ask, new Rng(1), 'hit');
    expect(w.people[0].abilities[ability]).toBe(2);
  });

  it('lets you try out for a team you’re good enough for, and join it', () => {
    const w = createWorld({ students: 30, seed: 4 });
    const me = w.people[0];
    me.activity = null;
    me.gender = 'girl';
    me.abilities.athletics = 3;
    const team = tryouts(w, 0).find((a) => a.id === 'soccer-girls');
    expect(team).toBeDefined();
    const run = startScene(tryoutScene('soccer-girls'), { w, you: 0, place: 'evening', present: [] })!;
    step(run, run.template.beats.go.options[0], new Rng(1), 'hit');
    expect(me.activity).toBe('soccer-girls');
    expect(tryouts(w, 0)).toEqual([]);
  });
});

