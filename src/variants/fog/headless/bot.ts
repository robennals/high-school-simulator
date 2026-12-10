/**
 * A bot in the player's seat, for measuring the game: how winnable it is, and whether every set of
 * starting cards is about as good (src/variants/fog/headless/cards-play.ts and profile-balance.ts).
 *
 * Styles:
 * - kind: follows people when they tell it something (asks more, or wraps up kindly when it's too soon),
 *   invites people it's Friendly with, and otherwise says what a friendly student would, never anything
 *   mean; walks up to people it likes; calls friends some evenings.
 * - random: clicks anything, like someone who hasn't learned the game.
 * - quiet: only answers when someone tells it something; stays quiet otherwise.
 * - mean: plays like kind, but puts someone down whenever it can.
 */
import { choose as policyChoose } from '../cards/policy';
import type { EveningCard } from '../cards/day';
import { addPlayer, type PlayerProfile } from '../cards/player';
import { Rng } from '../../../sim/rng';
import { bond, createWorld } from '../cards/world';
import type { Option } from '../play/options';
import { GOAL, Semester, type Choice, type NpcRules, type EveningOption, type Seat, type TalkView, type WeekRecap } from '../play/semester';

export type Style = 'kind' | 'random' | 'quiet' | 'mean';
export const STYLES: readonly Style[] = ['kind', 'random', 'quiet', 'mean'];
const MEAN = new Set(['putdown', 'tease', 'rumor']);

export class Bot implements Seat {
  weeks: { friends: number; standing: number }[] = [];
  threads = 0;
  said = 0;
  listened = 0;
  deep = 0;
  constructor(
    private sem: Semester,
    private style: Style,
    private rng: Rng,
  ) {}

  get w() {
    return this.sem.w;
  }

  async choose(title: string, _q: string, groups: number[][]): Promise<number[] | null> {
    if (!groups.length) return null;
    if (this.style === 'random') return this.rng.chance(0.15) ? null : groups[this.rng.int(groups.length)];
    // Walk up to whoever you like most; with nobody yet, a small group.
    const like = (g: number[]) => g.reduce((t, id) => t + Math.max(0, bond(this.w, this.sem.pid, id)), 0) - g.length * 0.1;
    if (title === 'Saturday') return groups[0];
    return [...groups].sort((a, b) => like(b) - like(a))[0];
  }

  async notice() {}

  async evening(options: EveningOption[]): Promise<EveningCard> {
    const ok = options.filter((o) => o.ok);
    if (this.style === 'random') return ok[this.rng.int(ok.length)].key;
    const day = this.w.day % 7;
    if (ok.some((o) => o.key === 'friends') && day % 2 === 0) return 'friends';
    if (day === 1 || day === 3) return 'homework';
    return day === 4 ? 'practice' : 'rest';
  }

  async move(v: TalkView, options: Option[]): Promise<Choice | 'leave'> {
    const thread = options.filter((o) => o.reply);
    if (this.style === 'random') {
      if (thread.length) return thread[this.rng.int(thread.length)];
      if (!options.length || this.rng.chance(0.2)) return null;
      return options[this.rng.int(options.length)];
    }
    if (thread.length) {
      this.deep++;
      // Go on when it's not too soon; otherwise end it kindly.
      const on = thread.find((o) => o.reply === 'tellMore' || (o.reply === 'askMore' && o.result !== 'flat'));
      return on ?? thread.find((o) => o.reply === 'wrap') ?? thread[0];
    }
    if (this.style === 'quiet') return null;
    if (this.style === 'mean') {
      const down = options.find((o) => o.key === 'putdown');
      if (down) return down;
    }
    // Friends need time one-on-one: invite whoever you're Friendly with but not yet Friends.
    const invite = options
      .filter((o) => o.key === 'invite' && bond(this.w, this.sem.pid, o.target) >= 4 && bond(this.w, this.sem.pid, o.target) < 8)
      .sort((a, b) => bond(this.w, this.sem.pid, b.target) - bond(this.w, this.sem.pid, a.target))[0];
    if (invite) return invite;
    // Otherwise, what a friendly student would say: the AI's own choice, with the mean cards taken out.
    // It judges with no particular personality: the AI's habits (a reserved student speaking up less)
    // aren't rules, and the player isn't bound by them. Only the rules' effects of the player's cards
    // should make a difference.
    const pid = this.sem.pid;
    const owned = new Set([...v.s.owned.get(pid)!].filter((k) => !MEAN.has(k.split(':')[0])));
    const me = this.w.people[pid];
    const real = me.personality;
    me.personality = { ...real, E: 0, A: 0, C: 0, N: 0, O: 0 };
    let intent;
    try {
      intent = policyChoose({ w: this.w, c: v.s.c, me: pid, last: v.s.c.plays.at(-1) ?? null }, owned);
    } finally {
      me.personality = real;
    }
    if (intent.urgency === 0) return null;
    const option = options.find((o) => o.key === intent.key && o.target === intent.target) ?? null;
    if (option) this.said++;
    return option;
  }

  async listen(): Promise<'listen'> {
    this.listened++;
    return 'listen';
  }

  async ended() {}

  async recap(r: WeekRecap) {
    this.weeks.push({ friends: r.friends.length, standing: r.standing });
    this.threads += r.threads;
  }
}

/** How one semester went. */
export interface Result {
  won: boolean;
  bot: Bot;
  /** The first week the bot had the goal's Friends, or −1. */
  firstWeek: number;
}

/** Play one semester at school `seed` with this profile and style. */
export async function playSemester(profile: PlayerProfile, style: Style, seed: number, npcs: NpcRules = 'ai'): Promise<Result> {
  const w = createWorld({ students: 200, seed });
  const pid = addPlayer(w, profile).id;
  const sem = new Semester(w, pid, npcs);
  const bot = new Bot(sem, style, new Rng(seed * 7919));
  sem.seat = bot;
  await sem.run();
  return { won: sem.won, bot, firstWeek: bot.weeks.findIndex((x) => x.friends >= GOAL.friends) };
}
