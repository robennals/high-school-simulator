/**
 * The School Map, in text (docs/design/scenes.md): the whole board at a glance. No fog in v1, so it shows
 * everything — every lunch crowd, who leads it, where each person stands, who respects them, and how they
 * feel about you.
 */
import { LEVEL } from '../cards/rules';
import { bond, friendsOf, outranks, respect } from '../cards/world';
import { first, place, type Game } from './game';
import { crowds, letsIn } from './crowds';
import { MOVES } from './types';

/** Someone respects you when their Respect for you is at least this (it starts at 2). */
const RESPECTS = 3;


/** How many people here respect `id` (Respect 3+). */
function respectedBy(g: Game, id: number): number {
  let n = 0;
  for (let o = 0; o < g.w.n; o++) if (o !== id && respect(g.w, o, id) >= RESPECTS) n++;
  return n;
}

/** How you and someone stand: ♥ their Bond with you, and whether one of you outranks the other. */
function toYou(g: Game, id: number): string {
  const b = bond(g.w, g.you, id);
  const heart = b >= LEVEL.friends ? '♥♥' : b >= LEVEL.friendly ? '♥' : b <= LEVEL.cool ? '✗' : '';
  const rank = outranks(g.w, id, g.you) ? '▲' : outranks(g.w, g.you, id) ? '▼' : '';
  return heart + rank;
}

export function schoolMap(g: Game): string {
  const w = g.w;
  const c = crowds(w);
  const list = [...c.members.entries()].sort(([, a], [, b]) => Math.min(...a.map((id) => place(g, id))) - Math.min(...b.map((id) => place(g, id))));
  const lines = [
    '',
    '═══ The School Map ═══',
    'Crowds (who usually sits together), highest first. ★ leads the crowd. Each person: name #place (outranks N, respected by N).',
    'Toward you: ♥ likes you, ♥♥ friend, ✗ dislikes you, ▲ outranks you, ▼ you outrank them.',
  ];
  for (const [t, ids] of list) {
    const lead = c.leader.get(t)!;
    const members = [...ids].sort((a, b) => place(g, a) - place(g, b)).map((id) => `${id === lead ? '★' : ''}${id === g.you ? 'YOU' : first(g, id)} #${place(g, id)} (${w.rank[id]}, ${respectedBy(g, id)})${id !== g.you && toYou(g, id) ? ` ${toYou(g, id)}` : ''}`);
    const name = t === c.of[g.you] ? 'Your crowd' : `${first(g, lead)}’s crowd`;
    const shut = t !== c.of[g.you] && !letsIn(w, c, t, g.you) ? ' · no room for you' : '';
    lines.push(`• ${name}${shut}: ${members.join(', ')}`);
  }
  const loners = [...c.of.keys()].filter((id) => id !== g.you && c.of[id] < 0).map((id) => first(g, id));
  if (loners.length) lines.push(`• No crowd: ${loners.join(', ')}`);
  const over: string[] = [];
  const under: string[] = [];
  const fans: string[] = [];
  const foes: string[] = [];
  for (let o = 0; o < w.n; o++) {
    if (o === g.you) continue;
    if (outranks(w, o, g.you)) under.push(first(g, o));
    if (outranks(w, g.you, o)) over.push(first(g, o));
    if (respect(w, o, g.you) >= RESPECTS) fans.push(first(g, o));
    if (bond(w, g.you, o) <= LEVEL.cool) foes.push(first(g, o));
  }
  const none = (xs: string[]) => (xs.length ? xs.join(', ') : 'nobody yet');
  lines.push(
    '',
    `You: #${place(g)} of ${w.n}, outrank ${w.rank[g.you]}, respected by ${respectedBy(g, g.you)}.`,
    `  Friends: ${none(friendsOf(w, g.you).map((id) => first(g, id)))}`,
    `  Outrank you: ${none(under)}`,
    `  You outrank: ${none(over)}`,
    `  Respect you: ${none(fans)}`,
    `  Dislike you: ${none(foes)}`,
  );
  return lines.join('\n');
}

/** The moves and the roll, for `?`. */
export function rules(): string {
  return [
    '',
    '═══ How it works ═══',
    'Rolls: two dice plus bonuses. 10 or more: it works. 7–9: it works, at a cost. 6 or less: it fails.',
    'With no bonuses that’s 17% / 42% / 42%. Each +1 shifts it by about one-sixth toward working; bonuses add up to at most ±3.',
    'Bonuses come from who likes you, who outranks you, who the room sides with, which friends are watching, what you’re good at, and whether you’re drained.',
    '',
    'The moves:',
    ...Object.values(MOVES).map((m) => `  ${m.name}: ${m.means}`),
  ].join('\n');
}
