/**
 * Are all starting cards about equally good? Plays semesters with the kind bot (src/variants/dice/headless/bot.ts),
 * swapping one profile choice at a time and keeping everything else the same, on the same schools. A
 * fair game shows every choice in a group ending up about as well off.
 *
 *   pnpm profile-balance [--seeds 4] [--group skills|traits|hobbies|shirts]
 *
 * Opinions aren't compared: every topic's opinions are spread the same way across the school.
 */
import type { PlayerProfile, TraitCard } from '../cards/player';
import { TRAIT_CARDS } from '../cards/player';
import { ABILITIES, INTERESTS, LOOKS } from '../../../sim/content';
import { playSemester } from './bot';

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
};

/** Everyone starts from this; each variant changes one thing. */
const BASE: PlayerProfile = {
  first: 'Sam',
  last: 'Player',
  gender: 'girl',
  best: 'arts',
  interests: ['basketball'],
  opinions: [
    { topic: 4, stance: 1 },
    { topic: 7, stance: -1 },
  ],
  traits: [],
  look: 'plain',
  prompt: false,
};

const GROUPS: Record<string, [string, PlayerProfile][]> = {
  skills: ABILITIES.map((best) => [best, { ...BASE, best }]),
  traits: [['(none)', BASE], ...(Object.keys(TRAIT_CARDS) as TraitCard[]).map((t): [string, PlayerProfile] => [t, { ...BASE, traits: [t] }])],
  hobbies: INTERESTS.map((i) => [i, { ...BASE, interests: [i] }]),
  shirts: LOOKS.flatMap((look) => [
    [`${look}`, { ...BASE, look }],
    [`${look} + prompt`, { ...BASE, look, prompt: true }],
  ]),
};

const seeds = Number(arg('seeds', '4'));
const groups = process.argv.includes('--group') ? [arg('group', '')] : Object.keys(GROUPS);
for (const group of groups) {
  const variants = GROUPS[group];
  if (!variants) throw new Error(`unknown group ${group}: use ${Object.keys(GROUPS).join(', ')}`);
  console.log(`\n${group} (${seeds} schools each): won, then week-16 Friends and Standing`);
  const rows: { name: string; won: number; friends: number; standing: number }[] = [];
  for (const [name, profile] of variants) {
    let won = 0;
    let friends = 0;
    let standing = 0;
    for (let seed = 1; seed <= seeds; seed++) {
      const r = await playSemester(profile, 'kind', seed);
      const last = r.bot.weeks.at(-1) ?? { friends: 0, standing: 0 };
      if (r.won) won++;
      friends += last.friends / seeds;
      standing += last.standing / seeds;
    }
    rows.push({ name, won, friends, standing });
    console.log(`  ${name.padEnd(18)} ${won}/${seeds}   Friends ${friends.toFixed(2)}   ⭐${standing.toFixed(2)}`);
  }
  const mean = (f: (r: (typeof rows)[number]) => number) => rows.reduce((t, r) => t + f(r), 0) / rows.length;
  const spread = (f: (r: (typeof rows)[number]) => number) => Math.max(...rows.map(f)) - Math.min(...rows.map(f));
  console.log(`  mean: Friends ${mean((r) => r.friends).toFixed(2)} (spread ${spread((r) => r.friends).toFixed(2)}), ⭐${mean((r) => r.standing).toFixed(2)} (spread ${spread((r) => r.standing).toFixed(2)})`);
}
