/**
 * Play whole semesters of the game with a bot in the player's seat (src/variants/dice/headless/bot.ts), to check the
 * game is winnable by playing well, and not by playing badly. Each style plays the same schools (seeds).
 *
 *   pnpm play-bots [--seeds 6] [--styles kind,random,quiet,mean] [--npcs ai|table] [--why]
 */
import type { PlayerProfile } from '../cards/player';
import { bond, friendsOf } from '../cards/world';
import { GOAL, WEEKS } from '../play/semester';
import { STYLES, playSemester, type Bot } from './bot';

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
};

const PROFILE: PlayerProfile = {
  first: 'Sam',
  last: 'Player',
  gender: 'girl',
  best: 'arts',
  interests: ['basketball', 'TV shows', 'books'],
  opinions: [
    { topic: 4, stance: 1 },
    { topic: 7, stance: -1 },
  ],
  traits: ['warm', 'curious'],
  look: 'artsy',
  prompt: false,
};

const seeds = Number(arg('seeds', '6'));
const npcs = arg('npcs', 'ai') === 'table' ? 'table' : 'ai';
const styles = arg('styles', STYLES.join(',')).split(',').map((name) => {
  const style = STYLES.find((s) => s === name);
  if (!style) throw new Error(`unknown style ${name}: use ${STYLES.join(', ')}`);
  return style;
});
console.log(`Goal: ${GOAL.friends} Friends and ⭐${GOAL.standing} by week ${WEEKS}. ${seeds} schools per style. Others in your conversations: ${npcs === 'table' ? 'table rules' : 'their AI'}.\n`);
console.log('style    won  friends wk4/8/12/16      standing wk4/8/12/16   first week with 3 friends');
for (const style of styles) {
  let won = 0;
  const bots: Bot[] = [];
  const firstWeeks: string[] = [];
  for (let seed = 1; seed <= seeds; seed++) {
    const r = await playSemester(PROFILE, style, seed, npcs);
    if (r.won) won++;
    bots.push(r.bot);
    firstWeeks.push(r.firstWeek >= 0 ? String(r.firstWeek + 1) : '–');
    if (process.argv.includes('--why')) {
      const w = r.bot.w;
      const pid = w.playerId;
      const top = w.people.filter((p) => p.id !== pid).map((p) => bond(w, pid, p.id)).sort((a, b) => b - a).slice(0, 8);
      const ai = w.people.filter((p) => p.id !== pid).map((p) => friendsOf(w, p.id).length);
      console.log(`  ${style} seed ${seed}: top bonds ${top.join(' ')}; deep lines ${r.bot.deep}, whole threads ${r.bot.threads}, listened ${r.bot.listened}; AI friends mean ${(ai.reduce((a, b) => a + b, 0) / ai.length).toFixed(1)}`);
    }
  }
  const series = (f: (x: { friends: number; standing: number }) => number) => [4, 8, 12, 16].map((wk) => (bots.reduce((t, b) => t + f(b.weeks[wk - 1] ?? { friends: 0, standing: 0 }), 0) / bots.length).toFixed(1)).join(' / ');
  console.log(`${style.padEnd(8)} ${`${won}/${seeds}`.padEnd(4)} ${series((x) => x.friends).padEnd(24)} ${series((x) => x.standing).padEnd(22)} ${firstWeeks.join(' ')}`);
}
