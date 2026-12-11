import { describe, expect, it } from 'vitest';
import { createWorld } from '../create';
import { propHint } from '../looks';
import { beginPeriod, finishPeriod, isOver } from '../day';
import { ranksConsistent } from '../standing';
import { attack, friendly, like, setLike } from '../liking';
import { bid, canSplit, cleanup, defectors, groupsOf, join, resort, split, support } from '../rank';
import { PLAYER } from '../types';
import { complimentGrounds, moves, orderKey, playMove, startVisit, type Event, type Move } from '../visit';

const you = { name: 'Sam Player', gender: 'girl' as const, strength: 'arts' as const, look: 'sporty' as const };

describe('creating a school', () => {
  it('makes groups of 5 to 10 members with ranks', () => {
    const w = createWorld(1, you);
    expect(w.groups.length).toBe(5);
    for (const g of w.groups) {
      expect(g.members.length).toBeGreaterThanOrEqual(5);
      expect(g.members.length).toBeLessThanOrEqual(10);
      expect(new Set(g.members).size).toBe(g.members.length);
      expect(g.members).not.toContain(PLAYER);
    }
  });

  it('takes the size of the school from its settings', () => {
    const w = createWorld(1, you, { people: 80, groups: 8 });
    expect(w.n).toBe(81);
    expect(w.groups.length).toBe(8);
  });

  it('gives nobody a first name that could be a boy’s or a girl’s', () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (const p of createWorld(seed, you).people.slice(1)) expect(['Riley', 'Jordan', 'Kai', 'Sam']).not.toContain(p.name.split(' ')[0]);
    }
  });

  it('gives everyone a different first name, the player included', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const firsts = createWorld(seed, you).people.map((p) => p.name.split(' ')[0]);
      expect(new Set(firsts).size).toBe(firsts.length);
    }
  });

  it('starts with nobody known', () => {
    const w = createWorld(1, you);
    expect(w.know.seen.filter((x, i) => x && i !== PLAYER).length).toBe(0);
  });
});

describe('the witness rule', () => {
  it('raises the view of a witness who likes the target, and lowers one who dislikes them', () => {
    const w = createWorld(2, you);
    const [target, fan, critic] = [1, 2, 3];
    setLike(w, fan, target, 80);
    setLike(w, critic, target, -80);
    setLike(w, fan, PLAYER, 0);
    setLike(w, critic, PLAYER, 0);
    friendly(w, PLAYER, target, 5, [fan, critic], 'test');
    expect(like(w, fan, PLAYER)).toBeGreaterThan(0);
    expect(like(w, critic, PLAYER)).toBeLessThan(0);
  });
});

describe('attacks', () => {
  it('never raise any witness’s liking of the attacker, and raise Noticed', () => {
    const w = createWorld(3, you);
    const target = 1;
    const witnesses = [2, 3, 4, 5];
    setLike(w, 2, target, -90);
    setLike(w, 3, target, 90);
    setLike(w, 4, target, 0);
    setLike(w, 5, target, -50);
    const before = witnesses.map((x) => like(w, x, PLAYER));
    attack(w, PLAYER, target, 15, witnesses, 'test');
    witnesses.forEach((x, i) => expect(like(w, x, PLAYER)).toBeLessThanOrEqual(before[i]));
    expect(like(w, target, PLAYER)).toBeLessThan(0);
    expect(w.people[PLAYER].noticed).toBe(4);
    expect(w.people[PLAYER].meanness).toBe(1);
  });

  it('logs every change in liking for the player, with its cause', () => {
    const w = createWorld(3, you);
    friendly(w, PLAYER, 1, 5, [], 'you chatted');
    expect(w.changes.at(-1)).toMatchObject({ person: 1, cause: 'you chatted', seen: true });
  });
});

describe('rank, bids and splits', () => {
  const setup = () => {
    const w = createWorld(4, you);
    const g = w.groups[0];
    join(w, PLAYER, g);
    return { w, g, head: g.members[0] };
  };

  it('costs 15 liking from every member when a bid fails', () => {
    const { w, g, head } = setup();
    for (const m of g.members) if (m !== PLAYER) setLike(w, m, PLAYER, -10);
    const before = g.members.filter((m) => m !== PLAYER).map((m) => like(w, m, PLAYER));
    expect(bid(w, PLAYER, g)).toBe(false);
    g.members.filter((m) => m !== PLAYER).forEach((m, i) => expect(like(w, m, PLAYER)).toBeCloseTo(before[i] - 15));
    expect(g.members[0]).toBe(head);
  });

  it('swaps the head when a bid succeeds, and the old head turns against you', () => {
    const { w, g, head } = setup();
    for (const m of g.members) if (m !== PLAYER) setLike(w, m, PLAYER, 90);
    setLike(w, head, PLAYER, 50);
    expect(bid(w, PLAYER, g)).toBe(true);
    expect(g.members[0]).toBe(PLAYER);
    expect(g.members[1]).toBe(head);
    expect(like(w, head, PLAYER)).toBe(20);
  });

  it('takes exactly the members who like you more than their head when you split off', () => {
    const { w, g, head } = setup();
    const others = g.members.filter((m) => m !== PLAYER && m !== head);
    const fans = others.slice(0, 3);
    for (const m of others) {
      setLike(w, m, head, 30);
      setLike(w, m, PLAYER, fans.includes(m) ? 60 : 0);
    }
    expect(defectors(w, PLAYER, g).sort()).toEqual([...fans].sort());
    expect(canSplit(w, PLAYER, g)).toBe(true);
    const made = split(w, PLAYER, g, 'My crew');
    expect(made.members[0]).toBe(PLAYER);
    expect([...made.members.slice(1)].sort()).toEqual([...fans].sort());
    expect(g.members).not.toContain(PLAYER);
    for (const f of fans) expect(g.members).not.toContain(f);
  });

  it('dissolves a group that drops below 3 members', () => {
    const { w, g } = setup();
    g.members = g.members.slice(0, 2);
    cleanup(w);
    expect(g.alive).toBe(false);
    expect(groupsOf(w, g.members[0] ?? 1)).not.toContain(g);
  });

  it('keeps the head in place when the rest are re-sorted', () => {
    const { w, g, head } = setup();
    for (const m of g.members) setLike(w, m, g.members.at(-1)!, 100);
    resort(w);
    expect(g.members[0]).toBe(head);
  });
});

describe('a visit', () => {
  /** A visit with the player and three others, and a chosen event. */
  const visitWith = (seed: number, event: Event) => {
    const w = createWorld(seed, you);
    const v = startVisit(w, [1, 2, 3], true);
    v.event = event;
    return { w, v };
  };

  it('makes backing someone up the biggest single rise in liking of any move', () => {
    const rise = (move: Move, event: Event, target: number) => {
      const { w, v } = visitWith(5, event);
      for (const p of [1, 2, 3]) w.people[p].traits.common = 1;
      w.people[target].traits.strength = 'arts';
      const before = like(w, target, PLAYER);
      playMove(w, v, move);
      return like(w, target, PLAYER) - before;
    };
    const backUp = rise({ kind: 'answer', answer: 'backUp' }, { kind: 'attack', actor: 2, target: 1 }, 1);
    const others = [
      rise({ kind: 'chat', target: 1 }, { kind: 'quiet' }, 1),
      rise({ kind: 'compliment', target: 1, ability: 'arts' }, { kind: 'quiet' }, 1),
      rise({ kind: 'answer', answer: 'help' }, { kind: 'help', asker: 1, area: 'arts' }, 1),
      rise({ kind: 'answer', answer: 'admire' }, { kind: 'showoff', actor: 1, area: 'arts' }, 1),
    ];
    for (const r of others) expect(backUp).toBeGreaterThan(r);
  });

  it('disables moves that cost energy when you have none, but you can still leave', () => {
    const { w, v } = visitWith(6, { kind: 'attack', actor: 2, target: 1 });
    w.energy = 0;
    const opts = moves(w, v);
    expect(opts.find((o) => o.move.kind === 'chat')!.enabled).toBe(false);
    expect(opts.find((o) => o.move.kind === 'answer' && o.move.answer === 'backUp')!.enabled).toBe(false);
    expect(opts.find((o) => o.move.kind === 'leave')!.enabled).toBe(true);
    playMove(w, v, { kind: 'leave' });
    expect(v.over).toBe(true);
  });

  it('never leaves you better liked overall for laughing along than for staying out', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const total = (answer: 'laughAlong' | 'stayOut') => {
        const { w, v } = visitWith(seed, { kind: 'attack', actor: 2, target: 1 });
        const before = w.changes.length;
        playMove(w, v, { kind: 'answer', answer });
        return w.changes.slice(before).filter((c) => c.cause.includes('laugh') || c.cause.includes('put')).reduce((s, c) => s + c.delta, 0);
      };
      expect(total('laughAlong')).toBeLessThan(total('stayOut'));
    }
  });

  it('ends when there is nobody left to talk to', () => {
    const w = createWorld(7, you);
    const v = startVisit(w, [], true);
    playMove(w, v, { kind: 'answer', answer: 'stayOut' });
    expect(v.over).toBe(true);
  });

  it('shows the people met, and their groups', () => {
    const w = createWorld(8, you);
    const g = w.groups[0];
    startVisit(w, g.members.slice(0, 3), true);
    for (const p of g.members.slice(0, 3)) {
      expect(w.know.met[p]).toBe(1);
      expect(w.know.groups[`${p}:${g.id}`]).toBe(true);
    }
  });
});

describe('a semester', () => {
  it('runs to the end with nobody playing, and every group stays consistent', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const w = createWorld(seed, you);
      const summaries = [];
      while (!isOver(w)) {
        const p = beginPeriod(w);
        const s = finishPeriod(w, p, null);
        if (s) summaries.push(s);
        expect(ranksConsistent(w)).toBe(true);
      }
      expect(summaries.length).toBe(4);
      expect(w.day).toBe(20);
    }
  });

  it('runs to the end with a player making random moves', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const w = createWorld(seed, you);
      while (!isOver(w)) {
        const p = beginPeriod(w);
        const pick = p.shown[0];
        const v = startVisit(w, p.clusters[pick], true);
        while (!v.over) {
          const opts = moves(w, v).filter((o) => o.enabled);
          playMove(w, v, w.rng.pick(opts).move);
        }
        finishPeriod(w, p, pick);
        expect(ranksConsistent(w)).toBe(true);
      }
    }
  });

  it('puts no more clusters in the room than there are spots, and shows the people in them', () => {
    const w = createWorld(9, you);
    const p = beginPeriod(w);
    expect(p.shown.length).toBeLessThanOrEqual(w.settings.shownClusters);
    for (const i of p.shown) for (const x of p.clusters[i]) expect(w.know.seen[x]).toBe(1);
  });

  it('puts the people the player has met in the room, ahead of strangers', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const w = createWorld(seed, you);
      const friends = w.people.slice(1, 13).map((p) => p.id);
      for (const f of friends) w.know.met[f] = 1;
      const p = beginPeriod(w);
      const inRoom = new Set(p.shown.flatMap((i) => p.clusters[i]));
      const withFriends = p.clusters.filter((c) => c.some((x) => friends.includes(x)));
      // Every cluster with someone they've met is in the room, as far as the room has spots.
      expect(withFriends.filter((c) => c.every((x) => inRoom.has(x))).length).toBe(Math.min(withFriends.length, w.settings.shownClusters));
    }
  });
});

describe('review fixes', () => {
  it('never raises your support in a group for laughing along, even when its head is the attacker', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const w = createWorld(seed, you);
      const g = w.groups[0];
      join(w, PLAYER, g);
      const head = g.members[0];
      const outsider = w.groups[1].members.find((m) => !g.members.includes(m))!;
      const mates = g.members.filter((m) => m !== head && m !== PLAYER).slice(0, 2);
      for (const x of [head, ...mates]) {
        setLike(w, x, outsider, -60);
        w.people[x].traits.niceness = 0;
      }
      const v = startVisit(w, [head, outsider, ...mates], true);
      v.event = { kind: 'attack', actor: head, target: outsider };
      const before = support(w, g, PLAYER);
      const mark = w.changes.length;
      playMove(w, v, { kind: 'answer', answer: 'laughAlong' });
      const fromLaugh = w.changes.slice(mark).filter((c) => c.delta > 0 && /laugh/.test(c.cause));
      expect(fromLaugh).toEqual([]);
      expect(support(w, g, PLAYER)).toBeLessThanOrEqual(before + 1e-9);
    }
  });

  it('never takes the player along when someone else splits off', () => {
    const w = createWorld(4, you);
    const g = w.groups[0];
    join(w, PLAYER, g);
    const head = g.members[0];
    const leader = g.members[1];
    for (const m of g.members) {
      if (m === head || m === leader) continue;
      setLike(w, m, leader, 60);
      setLike(w, m, head, 0);
    }
    expect(defectors(w, leader, g)).not.toContain(PLAYER);
  });
});

describe('what the player knows', () => {
  it('learns only the names of people they see before school, not their groups or ranks', () => {
    const w = createWorld(10, you);
    const p = beginPeriod(w);
    for (const i of p.shown) {
      for (const x of p.clusters[i]) {
        expect(w.know.seen[x]).toBe(1);
        expect(w.know.met[x]).toBe(0);
        expect(Object.keys(w.know.groups).some((k) => k.startsWith(`${x}:`))).toBe(false);
      }
    }
  });

  it('learns nothing about a group from meeting one of its members alone', () => {
    const w = createWorld(12, you);
    const g = w.groups[0];
    const loner = w.people.find((p) => p.id !== PLAYER && !w.groups.some((x) => x.members.includes(p.id)))!.id;
    startVisit(w, [g.members[1], loner], true);
    expect(w.know.groups[`${g.members[1]}:${g.id}`]).toBeUndefined();
  });

  it('learns a group, and how a pair ranks, only for members seen together', () => {
    const w = createWorld(13, you);
    const g = w.groups[0];
    const [a, b, c] = g.members.slice(1, 4);
    startVisit(w, [a, b], true);
    expect(w.know.groups[`${a}:${g.id}`]).toBe(true);
    expect(w.know.groups[`${b}:${g.id}`]).toBe(true);
    expect(w.know.order[orderKey(g.id, a, b)]).toBe(true);
    startVisit(w, [c], true);
    expect(w.know.groups[`${c}:${g.id}`]).toBeUndefined();
    expect(w.know.order[orderKey(g.id, a, c)]).toBeUndefined();
    // Nobody here led anything, so the head stays unknown.
    expect(Object.keys(w.know.heads)).toHaveLength(0);
  });

  it('learns who leads a group by seeing them call its plan', () => {
    const w = createWorld(14, you);
    const g = w.groups[0];
    const head = g.members[0];
    let calls = 0;
    for (let i = 0; i < 40 && !calls; i++) {
      const v = startVisit(w, g.members.slice(0, 3), true);
      if (v.event.kind === 'call') calls++;
      else expect(w.know.heads[`${head}:${g.id}`]).toBeUndefined();
    }
    expect(calls).toBe(1);
    expect(w.know.heads[`${head}:${g.id}`]).toBe(true);
  });

  it('learns who is in a group on joining it', () => {
    const w = createWorld(11, you);
    const g = w.groups[0];
    const v = startVisit(w, [g.members[0]], true);
    v.event = { kind: 'invite', actor: g.members[0], group: g.id };
    playMove(w, v, { kind: 'answer', answer: 'accept' });
    for (const m of g.members) expect(w.know.groups[`${m}:${g.id}`]).toBe(true);
  });
});

describe('what you can compliment someone on', () => {
  it('offers no compliments with nothing to go on, and a hint from what they carry', () => {
    const w = createWorld(15, you);
    const bare = w.people.find((p) => p.id !== PLAYER && !p.prop)!;
    expect(complimentGrounds(w, bare.id)).toEqual([]);
    const v = startVisit(w, [bare.id], true);
    expect(moves(w, v).some((o) => o.move.kind === 'compliment')).toBe(false);
    const carrier = w.people.find((p) => p.id !== PLAYER && p.prop)!;
    const prop = carrier.prop!;
    expect(complimentGrounds(w, carrier.id)).toContainEqual({ ability: propHint(prop), why: `their ${prop.replace(/^an? /, '')}`, sure: false });
  });

  it('knows for sure what someone is good at after asking, or seeing them show off', () => {
    const w = createWorld(16, you);
    const p = w.people.find((x) => x.id !== PLAYER && !x.prop)!;
    w.know.showedOff[`${p.id}:${p.traits.strength}`] = true;
    expect(complimentGrounds(w, p.id)).toEqual([{ ability: p.traits.strength, why: 'when you saw them show off', sure: true }]);
  });
});

describe('clues before you meet someone', () => {
  it('dresses most group members the way their group dresses', () => {
    let members = 0;
    let alike = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const w = createWorld(seed, you);
      for (const g of w.groups) {
        for (const m of g.members) {
          if (w.groups.find((x) => x.members.includes(m)) !== g) continue;
          members++;
          if (w.people[m].look === g.look) alike++;
        }
      }
    }
    expect(alike / members).toBeGreaterThan(0.6);
  });

  it('makes kindness land better between people who dress alike', () => {
    const rise = (look: 'sporty' | 'techy') => {
      const w = createWorld(13, you);
      w.people[1].look = look;
      const before = like(w, 1, PLAYER);
      friendly(w, PLAYER, 1, 10, [], 'test');
      return like(w, 1, PLAYER) - before;
    };
    expect(you.look).toBe('sporty');
    expect(rise('sporty')).toBeGreaterThan(rise('techy'));
  });

  it('gives each group a catchy name, not just what it does', () => {
    const w = createWorld(1, you);
    expect(w.groups.map((g) => g.name)).toContain('The Varsity Crew');
  });

  it('makes chatting about a conversation starter land better than a plain chat', () => {
    const rise = (prop: string | null) => {
      const w = createWorld(12, you);
      w.people[1].prop = prop;
      w.people[1].traits.common = 1;
      const v = startVisit(w, [1], true);
      v.event = { kind: 'quiet' };
      const before = like(w, 1, PLAYER);
      playMove(w, v, { kind: 'chat', target: 1 });
      return like(w, 1, PLAYER) - before;
    };
    expect(rise('a sketchbook')).toBeGreaterThan(rise(null));
  });
});
