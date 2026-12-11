/**
 * Rank in a group comes from how much its members like you, with liking from higher-ranked members
 * counting for more. The head keeps the top spot until someone overtakes them with a bid, and anyone
 * can split off a faction of the members who like them more than their head.
 */
import { addLike, like, who } from './liking';
import { PLAYER, TUNING, type Group, type World } from './types';

/** How many colours there are for groups. */
export const PALETTE_SIZE = 8;

export function aliveGroups(w: World): Group[] {
  return w.groups.filter((g) => g.alive);
}

export function groupsOf(w: World, person: number): Group[] {
  return aliveGroups(w).filter((g) => g.members.includes(person));
}

/** 1-based rank, or 0 for someone not in the group. */
export function rankOf(g: Group, person: number): number {
  return g.members.indexOf(person) + 1;
}

/** How much a member at this rank counts: the head 2, the bottom 1. */
function weight(g: Group, index: number): number {
  const size = g.members.length;
  return size <= 1 ? 1 : 1 + (size - 1 - index) / (size - 1);
}

/** A person's support in a group: the members' average liking for them, weighted by the members' rank. */
export function support(w: World, g: Group, person: number): number {
  let total = 0;
  let weights = 0;
  g.members.forEach((m, i) => {
    if (m === person) return;
    const k = weight(g, i);
    total += k * like(w, m, person);
    weights += k;
  });
  return weights ? total / weights : 0;
}

function bySupport(w: World, g: Group, people: number[]): number[] {
  const s = new Map(people.map((p) => [p, support(w, g, p)]));
  return [...people].sort((a, b) => s.get(b)! - s.get(a)!);
}

/** Order every group fully by support, head included (only when a school is made). */
export function rankFromScratch(w: World): void {
  for (const g of aliveGroups(w)) g.members = bySupport(w, g, g.members);
}

/** Each night: everyone below the head re-sorted by support. The head stays until a bid. */
export function resort(w: World): void {
  for (const g of aliveGroups(w)) {
    if (g.members.length < 2) continue;
    g.members = [g.members[0], ...bySupport(w, g, g.members.slice(1))];
  }
}

/** A member below the head is shown as a rival when their support passes the head's. */
export function isRival(w: World, g: Group, person: number): boolean {
  return rankOf(g, person) > 1 && support(w, g, person) > support(w, g, g.members[0]);
}

export function canBid(w: World, person: number, g: Group): boolean {
  return g.alive && rankOf(g, person) > 1;
}

/**
 * A bid for head. If the bidder's support beats the head's, they take over and the old head turns
 * against them. If it doesn't, every member thinks less of them and rallies to the head.
 */
export function bid(w: World, person: number, g: Group, seen = true): boolean {
  const head = g.members[0];
  const won = support(w, g, person) > support(w, g, head);
  if (won) {
    g.members = [person, head, ...g.members.filter((m) => m !== person && m !== head)];
    g.since = w.day;
    addLike(w, head, person, TUNING.oldHead, `${who(w, person)} took over ${g.name} from them`, seen);
    w.news.push({ day: w.day, text: `${name(w, person)} took over ${g.name} from ${name(w, head)}.` });
  } else {
    for (const m of g.members) {
      if (m === person) continue;
      addLike(w, m, person, TUNING.failedBid, `${who(w, person)} made a bid for head of ${g.name} without enough support`, seen);
      if (m !== head) addLike(w, m, head, TUNING.failedBidHead, 'rallied to the head', seen);
    }
    w.news.push({ day: w.day, text: `${name(w, person)} tried to take over ${g.name}, and failed.` });
  }
  return won;
}

/**
 * The members who'd follow this person out of the group: everyone who likes them more than the head.
 * The player is never taken along by someone else: leaving a group is always their own choice.
 */
export function defectors(w: World, person: number, g: Group): number[] {
  const head = g.members[0];
  if (head === person) return [];
  return g.members.filter((m) => m !== person && m !== head && m !== PLAYER && like(w, m, person) > like(w, m, head));
}

export function canSplit(w: World, person: number, g: Group): boolean {
  return (
    g.alive &&
    rankOf(g, person) > 1 &&
    aliveGroups(w).length < w.settings.maxGroups &&
    defectors(w, person, g).length >= w.settings.splitMin
  );
}

/**
 * Start a new group, taking everyone who likes this person more than their head. The old head turns
 * against them, and so, a little, does everyone who stayed.
 */
export function split(w: World, person: number, g: Group, groupName: string, seen = true): Group {
  const head = g.members[0];
  const going = defectors(w, person, g).sort((a, b) => like(w, b, person) - like(w, a, person));
  const used = new Set(aliveGroups(w).map((x) => x.color));
  let color = 0;
  while (used.has(color) && color < PALETTE_SIZE - 1) color++;
  const made: Group = { id: w.groups.length, name: groupName, color, ability: g.ability, look: g.look, members: [person, ...going], alive: true, since: w.day };
  w.groups.push(made);
  g.members = g.members.filter((m) => m !== person && !going.includes(m));
  addLike(w, head, person, TUNING.splitOldHead, `${who(w, person)} split off from ${g.name}`, seen);
  for (const m of g.members) if (m !== head) addLike(w, m, person, TUNING.splitStayers, `${who(w, person)} split off from ${g.name}`, seen);
  w.news.push({ day: w.day, text: `${name(w, person)} split off from ${g.name} and started ${groupName}, taking ${going.length} with them.` });
  cleanup(w);
  return made;
}

/** Join a group at the bottom. */
export function join(w: World, person: number, g: Group): void {
  if (!g.members.includes(person)) g.members.push(person);
}

/** Groups under the minimum size break up; their members keep their other groups. */
export function cleanup(w: World): void {
  for (const g of aliveGroups(w)) {
    if (g.members.length >= w.settings.minGroupSize) continue;
    g.alive = false;
    g.members = [];
    w.news.push({ day: w.day, text: `${g.name} broke up.` });
  }
}

function name(w: World, id: number): string {
  return id === 0 ? 'You' : w.people[id].name;
}
