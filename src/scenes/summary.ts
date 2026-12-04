/**
 * What an outcome does, in a few words, for the choice cards: "Maya likes you more (+2); everyone here
 * respects you more". So every option says up front what it's for.
 */
import { shortName } from './names';
import type { Effect, SceneCtx } from './types';

export function summarize(effects: readonly Effect[], ctx: SceneCtx): string {
  const who = (role: string) => (role === 'you' ? 'you' : ctx.cast[role] === undefined ? role : shortName(ctx.w, ctx.cast[role]));
  const parts: string[] = [];
  for (const e of effects) {
    if (e.kind === 'bond') {
      const other = e.a === 'you' ? e.b : e.a;
      if (e.d) parts.push(`${who(other)} likes you ${e.d > 0 ? 'more' : 'less'} (${e.d > 0 ? '+' : ''}${e.d})`);
    } else if (e.kind === 'bondWatchers') parts.push(`everyone here likes ${who(e.b)} ${e.d > 0 ? 'more' : 'less'}`);
    else if (e.kind === 'win') parts.push(e.winner === 'you' ? `you rise over ${who(e.loser)} in front of everyone` : `${who(e.winner)} rises over you`);
    else if (e.kind === 'respect') parts.push(`${e.from === 'watchers' ? 'everyone here' : who(e.from)} respects ${who(e.to)} ${e.d > 0 ? 'more' : 'less'}`);
    else if (e.kind === 'energy' && e.d) parts.push(`⚡${e.d > 0 ? '+' : ''}${e.d}`);
    else if (e.kind === 'grades') parts.push(`grades ${e.d > 0 ? '+' : ''}${e.d}`);
    else if (e.kind === 'story') parts.push('people will hear about it');
    else if (e.kind === 'favor') parts.push(`${who(e.debtor)} owes you one`);
    else if (e.kind === 'hangout') parts.push(`you hang out with ${who(e.with)}`);
    else if (e.kind === 'split') parts.push('you start your own crowd');
    else if (e.kind === 'skill') parts.push(`you get better at ${e.ability === 'academics' ? 'schoolwork' : e.ability === 'athletics' ? 'sports' : e.ability === 'arts' ? 'art and music' : e.ability === 'humor' ? 'being funny' : e.ability}`);
    else if (e.kind === 'join') parts.push('you’re on the team');
  }
  return parts.length ? parts.join('; ') : 'nothing much changes';
}
