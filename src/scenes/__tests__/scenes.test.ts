import { describe, expect, it } from 'vitest';
import { createWorld } from '../../cards/world';
import { Rng } from '../../sim/rng';
import { SCENES } from '../data';
import { available, fill, oddsOf, startScene, step, type SceneRun } from '../engine';
import { chances } from '../roll';
import { newGame, playDay } from '../game';
import type { Place, SceneTemplate } from '../types';

const MOVES = new Set(['approach', 'help', 'ask', 'assert', 'standup', 'include', 'exclude', 'openup', 'listen', 'invite', 'gossip', 'laughoff', 'goalong', 'withdraw']);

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
    const said: string[] = [];
    const bot = { say: (t: string) => said.push(t), choose: async (_: string, options: string[]) => rng.int(options.length) };
    for (let d = 0; d < 7; d++) await playDay(g, bot);
    expect(g.w.day).toBe(7);
    expect(said.some((t) => t.includes('✦'))).toBe(true);
    expect(said.some((t) => t.includes('End of week 1'))).toBe(true);
  });
});
