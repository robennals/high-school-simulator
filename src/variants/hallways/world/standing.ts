/** How the player is doing: standing (for the bots), the week's summary, the lessons, and the semester's report. */
import { like } from './liking';
import { aliveGroups, groupsOf, rankOf } from './rank';
import { PLAYER, type News, type World } from './types';

export const FRIEND_AT = 60;
export const ENEMY_AT = -40;

export function friends(w: World, p = PLAYER): number[] {
  return w.people.filter((x) => x.id !== p && like(w, x.id, p) >= FRIEND_AT).map((x) => x.id);
}

export function enemies(w: World, p = PLAYER): number[] {
  return w.people.filter((x) => x.id !== p && like(w, x.id, p) <= ENEMY_AT).map((x) => x.id);
}

/**
 * Standing, the one measure the bots compare players by (the game itself has no single winning score):
 * each group's rank as a fraction (top 1, bottom 0), plus 1 per group led, plus (friends − enemies) / 10.
 */
export function standing(w: World, p = PLAYER): number {
  let s = 0;
  for (const g of groupsOf(w, p)) {
    const size = g.members.length;
    const r = rankOf(g, p);
    s += size > 1 ? (size - r) / (size - 1) : 1;
    if (r === 1) s += 1;
  }
  return s + (friends(w, p).length - enemies(w, p).length) / 10;
}

export interface Lesson {
  title: string;
  text: string;
}

/** The lessons, in the design's order (index + 1 is the lesson's number). */
export const LESSONS: Lesson[] = [
  {
    title: 'People watch the people everyone watches',
    text: 'Overnight, people warmed to you because those above them in their group like you. Win over the people near the top, and the rest follow.',
  },
  {
    title: 'Kindness others see builds your reputation',
    text: 'Being kind didn’t only win over the person you were kind to. The people watching who like them thought more of you too.',
  },
  {
    title: 'Standing up for someone earns their loyalty',
    text: 'Nothing bonds people like being backed up when they’re under attack. The attacker will remember, though.',
  },
  {
    title: 'Put-downs get you noticed, never liked',
    text: 'Your Noticed went up, and the people watching liked you less. Rank and groups run on being liked, so attention bought with put-downs counts for nothing.',
  },
  {
    title: 'Make your move once enough people back you',
    text: 'You claimed more standing than the group was ready to give you, and it cost you their liking. Wait until more of them like you than like the head.',
  },
  {
    title: 'Give to the group, and the group raises you up',
    text: 'Pitching in for the whole group raised you with everyone in it, even the people who weren’t there.',
  },
  {
    title: 'Get to know people before you invest in them',
    text: 'Because you’d asked about them first, you knew what they’re good at, and your compliment landed.',
  },
];

export interface ChangeLine {
  person: number;
  delta: number;
  cause: string;
}

export interface WeekSummary {
  week: number;
  changes: ChangeLine[];
  news: News[];
  lesson: Lesson | null;
  standing: number;
}

/**
 * The end of a week: the biggest changes in how people feel about you, each with its main cause; what
 * happened in the groups; and at most one lesson your week has just shown you.
 */
export function weekSummary(w: World, week: number): WeekSummary {
  const per = new Map<number, { delta: number; causes: Map<string, number> }>();
  for (const c of w.changes) {
    const e = per.get(c.person) ?? { delta: 0, causes: new Map() };
    e.delta += c.delta;
    e.causes.set(c.cause, (e.causes.get(c.cause) ?? 0) + c.delta);
    per.set(c.person, e);
  }
  const changes = [...per.entries()]
    .map(([person, e]) => ({ person, delta: e.delta, cause: [...e.causes.entries()].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0][0] }))
    .filter((c) => Math.abs(c.delta) >= 1)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    .slice(0, 5);
  const start = week * w.settings.daysPerWeek;
  const news = w.news.filter((n) => n.day >= start);
  const next = w.pendingLessons.shift();
  if (next !== undefined) w.lessons.push(next);
  w.changes = [];
  return { week, changes, news, lesson: next !== undefined ? LESSONS[next - 1] : null, standing: standing(w) };
}

export interface Report {
  led: string[];
  ranks: { group: string; rank: number; size: number }[];
  friends: number[];
  enemies: number[];
  noticed: number;
  lessons: Lesson[];
}

export function semesterReport(w: World): Report {
  const mine = groupsOf(w, PLAYER);
  return {
    led: mine.filter((g) => g.members[0] === PLAYER).map((g) => g.name),
    ranks: mine.map((g) => ({ group: g.name, rank: rankOf(g, PLAYER), size: g.members.length })),
    friends: friends(w),
    enemies: enemies(w),
    noticed: w.people[PLAYER].noticed,
    lessons: w.lessons.map((l) => LESSONS[l - 1]),
  };
}

/** For tests and bots: every living group's members are distinct, and none is in a dead group. */
export function ranksConsistent(w: World): boolean {
  return aliveGroups(w).every((g) => new Set(g.members).size === g.members.length && g.members.length >= w.settings.minGroupSize);
}
