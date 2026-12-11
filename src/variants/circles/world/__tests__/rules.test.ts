import { describe, expect, it } from 'vitest';
import { createWorld } from '../create';
import { attack, friendly, like, setLike } from '../liking';
import { bid, canSplit, cleanup, defectors, groupsOf, join, resort, split } from '../rank';
import { PLAYER } from '../types';

const you = { name: 'Sam Player', strength: 'arts' as const };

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
