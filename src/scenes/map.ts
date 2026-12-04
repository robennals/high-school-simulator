/**
 * The School Map, in text (docs/design/scenes.md): the whole board at a glance. No fog in v1, so it shows
 * everything — every lunch crowd, who leads it, where each person stands, who respects them, and how they
 * feel about you.
 */
import { LEVEL } from '../cards/rules';
import { bond, friendsOf, outranks, respect } from '../cards/world';
import { activityName, first, place, type Game } from './game';
import { daysWith, profile } from './knowing';
import { backers, crowds, crowdsOf, everyoneIn, letsIn, strengthIn, teams } from './crowds';
import { MOVES } from './types';

/** Someone respects you when their Respect for you is at least this (it starts at 2). */
const RESPECTS = 3;


/** How many people here respect `id` (Respect 3+). */
function respectedBy(g: Game, id: number): number {
  let n = 0;
  for (let o = 0; o < g.w.n; o++) if (o !== id && respect(g.w, o, id) >= RESPECTS) n++;
  return n;
}

/** What the map shows about one person: everything you know, or only their name if you've never spent time with them. */
export interface PersonInfo {
  id: number;
  name: string;
  you: boolean;
  leads: boolean;
  /** Whether you've spent time with them (otherwise everything else is unknown). */
  known: boolean;
  place: number;
  outranks: number;
  respectedBy: number;
  /** ♥ likes you, ♥♥ friend, ✗ dislikes you; ▲ outranks you, ▼ you outrank them. */
  toYou: string;
  /** What you've found out: chemistry, what they're good at. */
  profile: string;
}

export function personInfo(g: Game, id: number, lead: number): PersonInfo {
  return {
    id,
    name: id === g.you ? 'You' : first(g, id),
    you: id === g.you,
    leads: id === lead,
    known: id === g.you || daysWith(g.found, id) > 0,
    place: place(g, id),
    outranks: g.w.rank[id],
    respectedBy: respectedBy(g, id),
    toYou: id === g.you ? '' : toYou(g, id),
    profile: id === g.you ? '' : profile(g.w, g.found, g.you, id),
  };
}

/** One person on the text map. */
function person(g: Game, id: number, lead: number): string {
  const p = personInfo(g, id, lead);
  const star = p.leads ? '★' : '';
  if (p.you) return `${star}YOU #${p.place} (${p.outranks}, ${p.respectedBy})`;
  if (!p.known) return `${star}${p.name} ?`;
  return `${star}${p.name} #${p.place} (${p.outranks}, ${p.respectedBy})${p.toYou ? ` ${p.toYou}` : ''} [${p.profile}]`;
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
    'Crowds (who usually sits together), highest first. ★ leads the crowd. Everyone knows who sits where and who leads;',
    'the rest you only know about people you’ve spent time with. Anyone you haven’t: name ?.',
    'People you know: name #place (outranks N, respected by N), then toward you: ♥ likes you, ♥♥ friend, ✗ dislikes you, ▲ outranks you, ▼ you outrank them;',
    'then what you’ve found out (? means a guess): how well you get on (✦✦✦ really click, ✦✦ click, ✦ some, · nothing much, ⊘ don’t click), and what they’re good at.',
  ];
  for (const [t, ids] of list) {
    const lead = c.leader.get(t)!;
    const members = [...ids].sort((a, b) => place(g, a) - place(g, b)).map((id) => person(g, id, lead));
    const yours = crowdsOf(c, g.you).includes(t);
    const name = t === c.of[g.you] ? `Your main crowd (you: ${strengthIn(w, g.you, everyoneIn(c, t))})` : yours ? `${first(g, lead)}’s crowd (you sit with them some days: ${strengthIn(w, g.you, everyoneIn(c, t))})` : `${first(g, lead)}’s crowd`;
    const shut = !yours && !letsIn(w, c, t, g.you) ? ' · no room for you' : '';
    const floaters = (c.around.get(t) ?? []).map((id) => person(g, id, -1));
    lines.push(`• ${name}${shut}: ${members.join(', ')}${floaters.length ? ` · also sits with them some days: ${floaters.join(', ')}` : ''}`);
  }
  const loners = [...c.of.keys()].filter((id) => id !== g.you && c.of[id] < 0).map((id) => first(g, id));
  if (loners.length) lines.push(`• No crowd: ${loners.join(', ')}`);
  lines.push('', 'Teams and clubs (★ leads it). Your strength in each group: core = 2+ friends in it, regular = 2+ people in it like you, on the edge = neither.');
  for (const team of teams(w).values()) {
    const yours = team.members.includes(g.you) ? ` · you: ${strengthIn(w, g.you, team.members)}` : '';
    const top = [...team.members].sort((a, b) => place(g, a) - place(g, b)).slice(0, 6).map((id) => person(g, id, team.leader));
    lines.push(`• ${activityName(team.activity)} (${team.members.length})${yours}: ${top.join(', ')}${team.members.length > 6 ? ', …' : ''}${team.members.includes(team.leader) && !top.some((t) => t.startsWith('★')) ? ` · led by ${first(g, team.leader)}` : ''}`);
  }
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
    `  Would start a new crowd with you (friends not close to their own crowd’s leader): ${none(backers(w, c, g.you).map((id) => first(g, id)))}`,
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
