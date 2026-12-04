/**
 * Play the scene game in the terminal (docs/design/scenes.md). The browser version is scenes.html.
 *
 *   pnpm scenes [--seed 1] [--days 10]          play: type the number of your choice
 *   pnpm scenes --auto [--seed 1] [--days 5]    a bot picks at random, and prints the week
 */
import { createInterface } from 'node:readline/promises';
import { board, newGame, playDay, type Choice, type Player, type SayKind } from '../scenes/game';
import { rules, schoolMap } from '../scenes/map';
import { Rng } from '../sim/rng';

const arg = (name: string, fallback: number) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? Number(process.argv[i + 1]) : fallback;
};
const auto = process.argv.includes('--auto');
const seed = arg('seed', 1);
const days = arg('days', auto ? 5 : 14);
const g = newGame(seed);

/** How each kind of line looks in a terminal. */
function show(text: string, kind: SayKind = 'text') {
  if (kind === 'day') console.log(`\n━━ ${text} ━━  ${board(g)}`);
  else if (kind === 'week') console.log(`\n━━ ${text} ━━`);
  else if (kind === 'title') console.log(`\n  ✦ ${text}`);
  else if (kind === 'roll') console.log(`  🎲 ${text}`);
  else if (kind === 'place') console.log(`\n${text}`);
  else if (kind === 'news') console.log(`  • ${text}`);
  else if (kind === 'ladder') console.log(text);
  else console.log(`  ${text}`);
}

const pct = (n36: number) => `${Math.round((100 * n36) / 36)}%`;

/** A choice as one or two lines: its move, label and cost, then the odds with every reason. */
function line(c: Choice): string {
  const tag = c.move && !c.label.toLowerCase().startsWith(c.move.toLowerCase()) ? `[${c.move}] ` : '';
  const head = `${tag}${c.label}${c.cost ? ` (${c.cost}⚡)` : ''}`;
  if (!c.odds) return c.move ? `${head}  — no roll` : head;
  const o = c.odds;
  const why = o.mods.length ? o.mods.map((m) => `${m.d > 0 ? '+' : '−'}${Math.abs(m.d)} ${m.why}`).join(', ') : 'nothing helping or hurting';
  return `${head}\n          roll 2d6 ${o.mod >= 0 ? '+' : '−'}${Math.abs(o.mod)} (${why}): works ${pct(o.hit)} · at a cost ${pct(o.mixed)} · fails ${pct(o.miss)}`;
}

let player: Player;
let close = () => {};
if (auto) {
  const rng = new Rng(seed + 99);
  player = {
    say: (t, k) => show(t, k),
    choose: async (prompt, options) => {
      const i = rng.int(options.length);
      console.log(`${prompt}\n${options.map((o, j) => `   ${j === i ? '▶' : ' '} ${j + 1}. ${line(o)}`).join('\n')}`);
      return i;
    },
  };
} else {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  close = () => rl.close();
  player = {
    say: (t, k) => show(t, k),
    choose: async (prompt, options) => {
      console.log(`${prompt}${prompt === 'What do you do?' ? ` (⚡${g.w.people[g.you].energy})` : ''}\n${options.map((o, j) => `   ${j + 1}. ${line(o)}`).join('\n')}`);
      for (;;) {
        const answer = (await rl.question('> (number, m = map, ? = rules) ')).trim();
        if (answer === 'm') console.log(schoolMap(g));
        else if (answer === '?') console.log(rules());
        const n = Number(answer);
        if (n >= 1 && n <= options.length) return n - 1;
      }
    },
  };
}
const me = g.w.people[g.you];
console.log(`You are ${me.name}, a freshman. Best at: ${Object.entries(me.abilities).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, v]) => `${k} ${v}`).join(', ')}.${me.activity ? ` You do ${me.activity} after school.` : ''}`);
console.log('Type m at any choice to see the School Map, or ? for how rolls and moves work.');
for (let d = 0; d < days; d++) await playDay(g, player);
close();
