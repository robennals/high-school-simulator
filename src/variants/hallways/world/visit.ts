/**
 * A visit to a cluster: up to five rounds. Each round someone does something (an event), the player
 * answers or makes a move of their own, and the others react. Clusters the player isn't in play out the
 * same way, without them.
 */
import { ABILITIES, type Ability } from '../../../sim/content';
import { propHint } from './looks';
import { addLike, attack, commonScale, friendly, like, who } from './liking';
import { aliveGroups, bid, canBid, canSplit, groupsOf, join, rankOf, split, support } from './rank';
import { PLAYER, TRAIT_KEYS, TUNING, type Group, type TraitKey, type World } from './types';

export type Event =
  | { kind: 'attack'; actor: number; target: number }
  | { kind: 'attackYou'; actor: number }
  | { kind: 'help'; asker: number; area: Ability }
  | { kind: 'need'; group: number; area: Ability }
  | { kind: 'call'; head: number; group: number }
  | { kind: 'showoff'; actor: number; area: Ability }
  | { kind: 'invite'; actor: number; group: number }
  | { kind: 'snub'; actor: number }
  | { kind: 'quiet' };

/** Moves that answer the current event. */
export type Answer =
  | 'backUp' | 'laughAlong' | 'stayOut'
  | 'help' | 'pitchIn'
  | 'goAlong' | 'pushBack'
  | 'admire'
  | 'accept' | 'decline'
  | 'shrugOff' | 'callOut'
  | 'laughOff' | 'hitBack' | 'ignore';

export type Move =
  | { kind: 'chat' | 'ask' | 'tease'; target: number }
  | { kind: 'compliment'; target: number; ability: Ability }
  | { kind: 'answer'; answer: Answer }
  | { kind: 'bid'; group: number }
  | { kind: 'split'; group: number; name: string }
  | { kind: 'leave' };

export interface MoveOption {
  move: Move;
  cost: number;
  enabled: boolean;
}

export interface Visit {
  /** Everyone in the cluster, the player included if they joined. */
  cluster: number[];
  withPlayer: boolean;
  round: number;
  event: Event;
  /** What happened, in order, as short lines for the screen. */
  log: string[];
  over: boolean;
  invited: boolean;
}

/**
 * What each move costs in energy. Small talk and quick reactions are cheap; real effort for someone
 * (standing up for them, helping) costs more, and so does making a play for a group.
 */
export const COST: Record<Answer | 'chat' | 'ask' | 'tease' | 'compliment' | 'bid' | 'split' | 'leave', number> = {
  chat: 1, ask: 1, compliment: 1, tease: 1, bid: 3, split: 4, leave: 0,
  backUp: 3, laughAlong: 0, stayOut: 0, help: 2, pitchIn: 2, goAlong: 0, pushBack: 0, admire: 1,
  accept: 0, decline: 0, shrugOff: 0, callOut: 1, laughOff: 0, hitBack: 1, ignore: 0,
};

const ANSWERS: Record<Event['kind'], Answer[]> = {
  attack: ['backUp', 'laughAlong', 'stayOut'],
  attackYou: ['laughOff', 'hitBack', 'ignore'],
  help: ['help'],
  need: ['pitchIn'],
  call: ['goAlong', 'pushBack'],
  showoff: ['admire'],
  invite: ['accept', 'decline'],
  snub: ['shrugOff', 'callOut'],
  quiet: [],
};

export function startVisit(w: World, cluster: number[], withPlayer: boolean): Visit {
  const v: Visit = { cluster: withPlayer ? [PLAYER, ...cluster.filter((x) => x !== PLAYER)] : cluster, withPlayer, round: 0, event: { kind: 'quiet' }, log: [], over: false, invited: false };
  if (withPlayer) {
    for (const p of v.cluster) meet(w, p);
    seeTogether(w, v.cluster);
  }
  v.event = nextEvent(w, v);
  return v;
}

/** The player has been in a cluster with this person: their ♥ shows from now on. */
export function meet(w: World, p: number): void {
  w.know.met[p] = 1;
  w.know.seen[p] = 1;
}

/** The key for a pair in a group whose order the player has seen. */
export function orderKey(group: number, a: number, b: number): string {
  return `${group}:${Math.min(a, b)}:${Math.max(a, b)}`;
}

/**
 * The player is with these people. For each group two or more of them are in, the player sees that they
 * belong together, and how each pair of them ranks. One member alone gives nothing away.
 */
function seeTogether(w: World, ppl: number[]): void {
  for (const g of aliveGroups(w)) {
    const here = ppl.filter((p) => p !== PLAYER && g.members.includes(p));
    if (here.length < 2) continue;
    for (const a of here) {
      w.know.groups[`${a}:${g.id}`] = true;
      for (const b of here) if (a < b) w.know.order[orderKey(g.id, a, b)] = true;
    }
  }
}

/** The player has seen this person around: they know their name, and nothing else yet. */
export function see(w: World, p: number): void {
  w.know.seen[p] = 1;
}

/** The player is in this group, so they know who else is in it. */
export function learnGroup(w: World, g: Group): void {
  for (const m of g.members) {
    w.know.seen[m] = 1;
    w.know.groups[`${m}:${g.id}`] = true;
    for (const o of g.members) if (m < o) w.know.order[orderKey(g.id, m, o)] = true;
  }
  w.know.heads[`${g.members[0]}:${g.id}`] = true;
}

export function others(v: Visit): number[] {
  return v.cluster.filter((x) => x !== PLAYER);
}

/** The group most of the cluster is from, if at least half are. */
function mainGroup(w: World, cluster: number[]): Group | null {
  const people = cluster.filter((x) => x !== PLAYER);
  let best: Group | null = null;
  let count = 0;
  for (const g of aliveGroups(w)) {
    const c = people.filter((p) => g.members.includes(p)).length;
    if (c > count) [best, count] = [g, c];
  }
  return best && count * 2 >= people.length ? best : null;
}

/** Who does what this round: picked from who's present, weighted by their traits. */
export function nextEvent(w: World, v: Visit): Event {
  const { rng } = w;
  const ppl = others(v);
  const options: { e: Event; weight: number }[] = [{ e: { kind: 'quiet' }, weight: 0.3 }];
  for (const a of ppl) {
    const t = w.people[a].traits;
    const meanWeight = Math.max(0, 0.5 - t.niceness) * (1 + t.drive) * TUNING.attackRate;
    const targets = ppl.filter((b) => b !== a);
    if (targets.length && meanWeight > 0) {
      const target = targets[rng.weighted(targets.map((b) => Math.max(1, 50 - like(w, a, b))))];
      options.push({ e: { kind: 'attack', actor: a, target }, weight: meanWeight });
    }
    if (v.withPlayer && meanWeight > 0) {
      options.push({ e: { kind: 'attackYou', actor: a }, weight: meanWeight * 0.5 * (like(w, a, PLAYER) < 20 ? 1 : 0.2) });
    }
    options.push({ e: { kind: 'showoff', actor: a, area: t.strength }, weight: 0.04 * (1 + t.drive) });
    if (v.withPlayer && like(w, a, PLAYER) < -20) options.push({ e: { kind: 'snub', actor: a }, weight: 0.15 });
  }
  if (ppl.length) options.push({ e: { kind: 'help', asker: rng.pick(ppl), area: rng.pick(ABILITIES) }, weight: 0.25 });
  const g = mainGroup(w, v.cluster);
  if (g) {
    options.push({ e: { kind: 'need', group: g.id, area: rng.pick(ABILITIES) }, weight: 0.2 });
    const top = ppl.filter((p) => g.members.includes(p)).sort((a, b) => rankOf(g, a) - rankOf(g, b))[0];
    if (top !== undefined && rankOf(g, top) <= 3) options.push({ e: { kind: 'call', head: top, group: g.id }, weight: 0.15 });
  }
  if (v.withPlayer && !v.invited) {
    for (const grp of aliveGroups(w)) {
      if (grp.members.includes(PLAYER) || support(w, grp, PLAYER) < TUNING.joinAt) continue;
      const inviter = ppl.find((p) => grp.members.includes(p));
      if (inviter !== undefined) options.push({ e: { kind: 'invite', actor: inviter, group: grp.id }, weight: 3 });
    }
  }
  const e = options[rng.weighted(options.map((o) => o.weight))].e;
  happen(w, v, e);
  return e;
}

/** What an event does by itself, before anyone answers. */
function happen(w: World, v: Visit, e: Event): void {
  const name = (p: number) => who(w, p);
  switch (e.kind) {
    case 'attack':
      attack(w, e.actor, e.target, 15, v.cluster, `${name(e.actor)} put them down`);
      v.log.push(`${name(e.actor)} mocks ${name(e.target)}.`);
      break;
    case 'attackYou':
      attack(w, e.actor, PLAYER, 15, v.cluster, '');
      v.log.push(`${name(e.actor)} mocks you.`);
      break;
    case 'help':
      v.log.push(`${name(e.asker)} is stuck on something (${e.area}).`);
      break;
    case 'need':
      v.log.push(`${w.groups[e.group].name} needs a hand with something (${e.area}).`);
      break;
    case 'call':
      // Whoever ranks highest among those here makes the call; only if that's the head do you learn who leads.
      if (v.withPlayer && rankOf(w.groups[e.group], e.head) === 1) w.know.heads[`${e.head}:${e.group}`] = true;
      v.log.push(`${name(e.head)} decides what ${w.groups[e.group].name} is doing later.`);
      break;
    case 'showoff':
      if (v.withPlayer) w.know.showedOff[`${e.actor}:${e.area}`] = true;
      v.log.push(`${name(e.actor)} shows off (${e.area}).`);
      break;
    case 'invite':
      w.know.groups[`${e.actor}:${e.group}`] = true;
      v.invited = true;
      v.log.push(`${name(e.actor)} asks you to sit with ${w.groups[e.group].name}.`);
      break;
    case 'snub':
      v.log.push(`${name(e.actor)} turns away from you.`);
      break;
    case 'quiet':
      break;
  }
}

/** Something the player could praise someone for, and why they think that person is good at it. */
export interface Grounds {
  ability: Ability;
  why: string;
  /** True when the player has seen or been told it, not just guessed it from a clue. */
  sure: boolean;
}

/**
 * What the player has to go on to compliment someone. You can't praise someone for nothing: you need a
 * reason to think they're good at something. A prop or a group they're in is a hint; having seen them
 * show off, or having asked them, is certain. One entry per ability, keeping the surest reason.
 */
export function complimentGrounds(w: World, p: number): Grounds[] {
  const found = new Map<Ability, Grounds>();
  const add = (g: Grounds) => {
    const old = found.get(g.ability);
    if (!old || (g.sure && !old.sure)) found.set(g.ability, g);
  };
  const person = w.people[p];
  const hint = person.prop ? propHint(person.prop) : null;
  if (hint && person.prop) add({ ability: hint, why: `their ${person.prop.replace(/^an? /, '')}`, sure: false });
  for (const g of aliveGroups(w)) if (g.members.includes(p) && w.know.groups[`${p}:${g.id}`]) add({ ability: g.ability, why: `being in ${g.name}`, sure: false });
  for (const a of ABILITIES) if (w.know.showedOff[`${p}:${a}`]) add({ ability: a, why: 'when you saw them show off', sure: true });
  if (w.know.traits[p].includes('strength')) add({ ability: person.traits.strength, why: 'they told you', sure: true });
  return [...found.values()];
}

/** The moves the player can make now. Moves that cost more energy than is left are disabled. */
export function moves(w: World, v: Visit): MoveOption[] {
  const out: MoveOption[] = [];
  const add = (move: Move, cost: number) => out.push({ move, cost, enabled: cost <= w.energy });
  for (const answer of ANSWERS[v.event.kind]) add({ kind: 'answer', answer }, COST[answer]);
  for (const target of others(v)) {
    add({ kind: 'chat', target }, COST.chat);
    add({ kind: 'ask', target }, COST.ask);
    for (const g of complimentGrounds(w, target)) add({ kind: 'compliment', target, ability: g.ability }, COST.compliment);
    add({ kind: 'tease', target }, COST.tease);
  }
  for (const g of groupsOf(w, PLAYER)) {
    if (canBid(w, PLAYER, g) && v.cluster.includes(g.members[0])) add({ kind: 'bid', group: g.id }, COST.bid);
    if (canSplit(w, PLAYER, g)) add({ kind: 'split', group: g.id, name: `${w.people[PLAYER].name.split(' ')[0]}'s crew` }, COST.split);
  }
  add({ kind: 'leave' }, 0);
  return out;
}

export function costOf(move: Move): number {
  return move.kind === 'answer' ? COST[move.answer] : COST[move.kind];
}

/**
 * The player makes a move; then the others react to this round's event, two of them chat, and the next
 * round begins (or the visit ends).
 */
export function playMove(w: World, v: Visit, move: Move): void {
  const cost = costOf(move);
  if (cost > w.energy || v.over) return;
  w.energy -= cost;
  const before = w.changes.length;
  playerMove(w, v, move);
  const sawKind = w.changes.slice(before).filter((c) => c.delta > 0 && c.cause.startsWith('saw you be kind')).length;
  if (sawKind >= 2) unlock(w, 2);
  if (move.kind === 'leave') return endVisit(w, v);
  finishRound(w, v, move.kind === 'answer');
}

/** A round of a cluster the player isn't in. */
export function autoRound(w: World, v: Visit): void {
  finishRound(w, v, false);
}

function finishRound(w: World, v: Visit, answered: boolean): void {
  othersReact(w, v, answered);
  chatter(w, v);
  v.round++;
  if (v.round >= w.settings.roundsPerVisit || others(v).length < (v.withPlayer ? 1 : 2)) return endVisit(w, v);
  v.event = nextEvent(w, v);
}

function endVisit(w: World, v: Visit): void {
  v.over = true;
  spreadNews(w, v.cluster);
}

function witnesses(v: Visit, ...not: number[]): number[] {
  return v.cluster.filter((x) => !not.includes(x));
}

function playerMove(w: World, v: Visit, move: Move): void {
  const P = PLAYER;
  const name = (p: number) => who(w, p);
  const e = v.event;
  switch (move.kind) {
    case 'chat': {
      const t = move.target;
      const prop = w.people[t].prop;
      const amount = (TUNING.chatBase * (1 + w.people[t].traits.common)) / 2 * (prop ? TUNING.propChat : 1);
      friendly(w, P, t, amount, witnesses(v, P, t), prop ? `you chatted about ${prop}` : 'you chatted');
      if (w.rng.chance(TUNING.chatReveal)) reveal(w, t);
      v.log.push(prop ? `You chat with ${name(t)} about ${prop}.` : `You chat with ${name(t)}.`);
      return;
    }
    case 'ask': {
      const t = move.target;
      friendly(w, P, t, TUNING.ask * commonScale(w, t), witnesses(v, P, t), 'you asked about them');
      w.asked[t]++;
      const key = reveal(w, t);
      v.log.push(`You ask ${name(t)} about themself${key ? ` and learn their ${key === 'common' ? 'common ground with you' : key}` : ''}.`);
      return;
    }
    case 'compliment': {
      const t = move.target;
      if (move.ability === w.people[t].traits.strength) {
        friendly(w, P, t, TUNING.complimentHit * commonScale(w, t), witnesses(v, P, t), `you complimented their ${move.ability}`);
        revealKey(w, t, 'strength');
        if (w.asked[t] > 0) unlock(w, 7);
        v.log.push(`You compliment ${name(t)}'s ${move.ability}. It lands.`);
      } else {
        addLike(w, t, P, TUNING.complimentMiss, `you complimented their ${move.ability}, which isn't their thing`);
        v.log.push(`You compliment ${name(t)}'s ${move.ability}. It falls flat.`);
      }
      return;
    }
    case 'tease': {
      attack(w, P, move.target, -TUNING.tease, witnesses(v, P, move.target), 'you put them down');
      unlock(w, 4);
      v.log.push(`You put ${name(move.target)} down.`);
      return;
    }
    case 'bid': {
      const g = w.groups[move.group];
      const won = bid(w, P, g);
      if (!won) unlock(w, 5);
      v.log.push(won ? `You take over ${g.name}!` : `You make a bid for head of ${g.name}. Not enough of them back you.`);
      return;
    }
    case 'split': {
      const g = w.groups[move.group];
      const made = split(w, P, g, move.name);
      learnGroup(w, made);
      v.log.push(`You split off from ${g.name} and start ${made.name}, with ${made.members.length - 1} others.`);
      return;
    }
    case 'leave':
      v.log.push('You leave.');
      return;
    case 'answer':
      return answer(w, v, move.answer, e);
  }
}

function answer(w: World, v: Visit, a: Answer, e: Event): void {
  const P = PLAYER;
  const name = (p: number) => who(w, p);
  if (a === 'backUp' && e.kind === 'attack') {
    const onlookers = witnesses(v, P, e.target, e.actor);
    friendly(w, P, e.target, TUNING.backUp * commonScale(w, e.target), onlookers, 'you stood up for them');
    addLike(w, e.actor, P, TUNING.backUpAttacker, 'you stood up to them');
    for (const x of onlookers) {
      if (like(w, x, e.target) >= like(w, x, e.actor)) addLike(w, x, P, TUNING.backUpOnlookers, `saw you stand up for ${name(e.target)}`);
    }
    unlock(w, 3);
    v.log.push(`You stand up for ${name(e.target)}.`);
  } else if (a === 'laughAlong' && e.kind === 'attack') {
    // Even the attacker doesn't warm to you for it: anti-social play never pays.
    attack(w, P, e.target, -TUNING.laughTarget, witnesses(v, P, e.target), 'you laughed at them');
    unlock(w, 4);
    v.log.push(`You laugh along.`);
  } else if (a === 'help' && e.kind === 'help') {
    const amount = e.area === w.people[P].traits.strength ? TUNING.helpStrength : TUNING.help;
    friendly(w, P, e.asker, amount * commonScale(w, e.asker), witnesses(v, P, e.asker), 'you helped them');
    v.log.push(`You help ${name(e.asker)}.`);
  } else if (a === 'pitchIn' && e.kind === 'need') {
    const g = w.groups[e.group];
    const mult = e.area === w.people[P].traits.strength ? TUNING.pitchStrength : 1;
    let rose = 0;
    for (const m of g.members) {
      if (m === P) continue;
      const here = v.cluster.includes(m);
      const amount = (here ? TUNING.pitchPresent : TUNING.pitchAbsent) * mult * commonScale(w, m);
      addLike(w, m, P, amount, here ? `you pitched in for ${g.name}` : `heard you pitched in for ${g.name}`, here);
      rose++;
    }
    if (rose >= 3) unlock(w, 6);
    v.log.push(`You pitch in for ${g.name}.`);
  } else if (a === 'goAlong' && e.kind === 'call') {
    addLike(w, e.head, P, TUNING.goAlong, 'you went along with their plan');
    v.log.push(`You go along with ${name(e.head)}'s plan.`);
  } else if (a === 'pushBack' && e.kind === 'call') {
    addLike(w, e.head, P, TUNING.pushBackHead, 'you pushed back on their plan');
    for (const o of witnesses(v, P, e.head)) if (like(w, o, e.head) < like(w, o, P)) addLike(w, o, P, TUNING.pushBackOthers, `you pushed back on ${name(e.head)}`);
    v.log.push(`You push back on ${name(e.head)}'s plan.`);
  } else if (a === 'admire' && e.kind === 'showoff') {
    friendly(w, P, e.actor, TUNING.admire * commonScale(w, e.actor), witnesses(v, P, e.actor), 'you admired them');
    v.log.push(`You tell ${name(e.actor)} that was impressive.`);
  } else if (a === 'accept' && e.kind === 'invite') {
    join(w, P, w.groups[e.group]);
    learnGroup(w, w.groups[e.group]);
    v.log.push(`You join ${w.groups[e.group].name}.`);
  } else if (a === 'callOut' && e.kind === 'snub') {
    addLike(w, e.actor, P, TUNING.callOutSnubber, 'you called them out');
    for (const o of witnesses(v, P, e.actor)) if (like(w, o, P) > like(w, o, e.actor)) addLike(w, o, P, TUNING.callOutWitness, `you called out ${name(e.actor)}`);
    v.log.push(`You call ${name(e.actor)} out.`);
  } else if (a === 'laughOff' && e.kind === 'attackYou') {
    for (const o of witnesses(v, P, e.actor)) addLike(w, o, P, TUNING.laughOffWitness, 'you laughed it off');
    v.log.push('You laugh it off.');
  } else if (a === 'hitBack' && e.kind === 'attackYou') {
    attack(w, P, e.actor, 15, witnesses(v, P, e.actor), 'you hit back');
    unlock(w, 4);
    v.log.push(`You hit back at ${name(e.actor)}.`);
  } else if (a === 'ignore' && e.kind === 'attackYou') {
    for (const o of witnesses(v, P, e.actor)) addLike(w, o, P, TUNING.ignoreWitness, 'you let it slide');
    v.log.push('You ignore it.');
  } else {
    v.log.push(a === 'stayOut' ? 'You stay out of it.' : a === 'decline' ? 'You say maybe another time.' : 'You shrug it off.');
  }
}

/** The others answer the event the way their traits lead them to. */
function othersReact(w: World, v: Visit, playerAnswered: boolean): void {
  const { rng } = w;
  const e = v.event;
  const ppl = others(v);
  const name = (p: number) => who(w, p);
  const wit = (...not: number[]) => v.cluster.filter((x) => !not.includes(x));
  switch (e.kind) {
    case 'attack':
      for (const x of ppl) {
        if (x === e.actor || x === e.target) continue;
        const t = w.people[x].traits;
        if (t.niceness >= 1 && like(w, x, e.target) > like(w, x, e.actor) && rng.chance(0.35)) {
          friendly(w, x, e.target, TUNING.backUp, wit(x, e.target, e.actor), '');
          addLike(w, e.actor, x, TUNING.backUpAttacker, '');
          v.log.push(`${name(x)} stands up for ${name(e.target)}.`);
        } else if (t.niceness < 0 && like(w, x, e.actor) > 20 && rng.chance(0.35)) {
          attack(w, x, e.target, -TUNING.laughTarget, wit(x, e.target), '');
          v.log.push(`${name(x)} laughs along.`);
        }
      }
      return;
    case 'attackYou':
      for (const x of ppl) {
        if (x === e.actor) continue;
        if (w.people[x].traits.niceness >= 1 && like(w, x, PLAYER) > like(w, x, e.actor) && rng.chance(0.3)) {
          addLike(w, e.actor, x, TUNING.backUpAttacker, '');
          addLike(w, x, e.actor, -10, '');
          v.log.push(`${name(x)} stands up for you.`);
        }
      }
      return;
    case 'help': {
      if (playerAnswered) return;
      const helper = ppl.find((x) => x !== e.asker && like(w, x, e.asker) > 20 && rng.chance(0.4));
      if (helper !== undefined) {
        friendly(w, helper, e.asker, TUNING.help, wit(helper, e.asker), '');
        v.log.push(`${name(helper)} helps ${name(e.asker)}.`);
      }
      return;
    }
    case 'need': {
      const g = w.groups[e.group];
      for (const x of ppl) {
        if (!g.members.includes(x) || !rng.chance(0.25)) continue;
        for (const m of g.members) if (m !== x) addLike(w, m, x, v.cluster.includes(m) ? TUNING.pitchPresent : TUNING.pitchAbsent, '');
        v.log.push(`${name(x)} pitches in.`);
      }
      return;
    }
    case 'call':
      for (const x of ppl) if (x !== e.head && rng.chance(0.5)) addLike(w, e.head, x, TUNING.goAlong, '');
      return;
    case 'showoff':
      for (const x of ppl) {
        if (x !== e.actor && like(w, x, e.actor) > 10 && rng.chance(0.3)) friendly(w, x, e.actor, TUNING.admire, wit(x, e.actor), '');
      }
      return;
    default:
      return;
  }
}

/** Two of the others chat: how friendships grow, and how the player sees who's close to whom. */
function chatter(w: World, v: Visit): void {
  const ppl = others(v);
  if (ppl.length < 2) return;
  const a = w.rng.pick(ppl);
  const b = w.rng.pick(ppl.filter((x) => x !== a));
  if (like(w, a, b) > -10) friendly(w, a, b, 3, v.cluster.filter((x) => x !== a && x !== b), '');
}

/**
 * News of attacks travels: anyone in a cluster with someone who knows of an attack may hear of it. If
 * they're a friend of the person attacked, they think less of the attacker.
 */
export function spreadNews(w: World, cluster: number[]): void {
  for (const atk of w.attacks) {
    if (!cluster.some((x) => atk.knowers.includes(x))) continue;
    for (const x of cluster) {
      if (atk.knowers.includes(x) || !w.rng.chance(TUNING.hearChance)) continue;
      atk.knowers.push(x);
      if (x !== atk.actor && like(w, x, atk.target) > TUNING.friendLine) {
        addLike(w, x, atk.actor, TUNING.friendHears, `heard ${who(w, atk.actor)} put ${who(w, atk.target)} down`, false);
      }
    }
  }
}

/** Reveal one trait the player doesn't know yet (or nothing if they know them all). */
export function reveal(w: World, p: number): TraitKey | null {
  const known = w.know.traits[p];
  const left = TRAIT_KEYS.filter((k) => !known.includes(k));
  if (!left.length) return null;
  const key = w.rng.pick(left);
  known.push(key);
  return key;
}

function revealKey(w: World, p: number, key: TraitKey): void {
  if (!w.know.traits[p].includes(key)) w.know.traits[p].push(key);
}

/** A lesson the player's own week has just shown them, to be explained in the week's summary. */
export function unlock(w: World, lesson: number): void {
  if (!w.lessons.includes(lesson) && !w.pendingLessons.includes(lesson)) w.pendingLessons.push(lesson);
}
