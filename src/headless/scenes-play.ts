/**
 * Play the scene game in the terminal (docs/design/scenes.md).
 *
 *   pnpm scenes [--seed 1] [--days 10]          play: type the number of your choice
 *   pnpm scenes --auto [--seed 1] [--days 5]    a bot picks at random, and prints the week
 */
import { createInterface } from 'node:readline/promises';
import { newGame, playDay, type Player } from '../scenes/game';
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
let player: Player;
let close = () => {};
if (auto) {
  const rng = new Rng(seed + 99);
  player = {
    say: (t) => console.log(t),
    choose: async (prompt, options) => {
      const i = rng.int(options.length);
      console.log(`${prompt}\n${options.map((o, j) => `   ${j === i ? '▶' : ' '} ${j + 1}. ${o}`).join('\n')}`);
      return i;
    },
  };
} else {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  close = () => rl.close();
  player = {
    say: (t) => console.log(t),
    choose: async (prompt, options) => {
      console.log(`${prompt}\n${options.map((o, j) => `   ${j + 1}. ${o}`).join('\n')}`);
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
