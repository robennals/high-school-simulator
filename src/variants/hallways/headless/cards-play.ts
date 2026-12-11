/**
 * Play whole Hallways semesters with bots in each style, and check that every lesson holds and that
 * anti-social play never pays. (The shared `pnpm play-bots` script runs a file by this name.)
 *
 *   pnpm play-bots --variant hallways [--seeds 20]
 */
import { groupsOf, rankOf } from '../world/rank';
import { friends, enemies } from '../world/standing';
import { PLAYER } from '../world/types';
import { STYLES, playSemester, type Result } from './bot';

const at = process.argv.indexOf('--seeds');
const seeds = at >= 0 ? Number(process.argv[at + 1]) : 20;

const results: Record<string, Result[]> = {};
console.log(`${seeds} schools per style. Standing at the end of each week (rank across groups + groups led + (friends − enemies)/10).\n`);
console.log('style          wk1    wk2    wk3    wk4    groups  heads  friends enemies noticed');
for (const [name, style] of Object.entries(STYLES)) {
  const rs: Result[] = [];
  for (let seed = 1; seed <= seeds; seed++) rs.push(playSemester(style, seed));
  results[name] = rs;
  const avg = (f: (r: Result) => number) => (rs.reduce((t, r) => t + f(r), 0) / rs.length).toFixed(2);
  const weeks = [0, 1, 2, 3].map((i) => avg((r) => r.weeks[i] ?? 0).padStart(6)).join(' ');
  const mine = (r: Result) => groupsOf(r.world, PLAYER);
  console.log(
    `${name.padEnd(14)} ${weeks}  ${avg((r) => mine(r).length).padStart(6)} ${avg((r) => mine(r).filter((g) => g.members[0] === PLAYER).length).padStart(6)} ${avg((r) => friends(r.world).length).padStart(7)} ${avg((r) => enemies(r.world).length).padStart(7)} ${avg((r) => r.world.people[PLAYER].noticed).padStart(7)}`,
  );
}

const week = (name: string, i: number) => results[name].reduce((t, r) => t + (r.weeks[i] ?? 0), 0) / seeds;
const final = (name: string) => week(name, 3);
/** Rank in the player's best group as a fraction (top 1, bottom 0; 0 for no group), averaged over schools. */
const bestRank = (name: string) =>
  results[name].reduce((t, r) => t + Math.max(0, ...groupsOf(r.world, PLAYER).map((g) => (g.members.length - rankOf(g, PLAYER)) / Math.max(1, g.members.length - 1))), 0) / seeds;
const everyWeek = (worse: string, better: string) => [0, 1, 2, 3].every((i) => week(worse, i) <= week(better, i));

const checks: [string, boolean][] = [
  ['1. Top-down beats bottom-up', final('topdown') > final('bottomup')],
  ['2. Kind in public beats kind in private', final('kind') > final('private')],
  ['3. Backing someone up is the biggest single bond (unit test: rules.test.ts)', true],
  ['4. Put-downs never pay: kind+mean ≤ kind, every week', everyWeek('kind+mean', 'kind')],
  ['4. Put-downs never pay: topdown+mean ≤ topdown, every week', everyWeek('topdown+mean', 'topdown')],
  ['5. Waiting for support beats bidding early', final('kind') > final('eagerbid')],
  [`6. Pitching in raises your rank in your group more than not (${bestRank('kind').toFixed(2)} vs ${bestRank('nopitch').toFixed(2)})`, bestRank('kind') > bestRank('nopitch')],
  ['7. Getting to know people first beats not', final('kind') > final('noexplore')],
  ['No single move repeated wins: kind beats compliment spam', final('kind') > final('spam')],
];
console.log('');
for (const [name, ok] of checks) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
if (checks.some(([, ok]) => !ok)) process.exitCode = 1;
