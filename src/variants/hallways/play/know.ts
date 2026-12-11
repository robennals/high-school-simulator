/**
 * "What you know": a card for each group you know anything about. Expanding a card lists the members you
 * know, highest first, with how much each likes you and their personality (if you know it). You only know
 * how two members rank if you've seen them together, so where you haven't, the list says so; and there
 * may be members you haven't met, so you never know someone's exact rank unless you're in the group.
 * Clicking a person shows everything you know about them, including all their groups.
 * People you've seen but can't place yet are listed at the bottom.
 */
import { h } from '../../../game/ui';
import { aliveGroups, rankOf } from '../world/rank';
import { PLAYER, type TraitKey, type World } from '../world/types';
import { orderKey } from '../world/visit';
import { PALETTE, clothes, heartBar, knownGroups, knownHead, nameTag, personalityChip, summary } from './people';

const TRAIT_TEXT: Record<TraitKey, (v: number | string) => string> = {
  strength: (v) => `Good at ${v}`,
  common: (v) => `In common with you ${v}/3`,
  niceness: (v) => `Niceness ${typeof v === 'number' && v > 0 ? '+' : ''}${v}`,
  drive: (v) => `Cares about rank ${v}/2`,
};
const TRAIT_ORDER: TraitKey[] = ['strength', 'common', 'niceness', 'drive'];

export class KnowPanel {
  private open = new Set<number>();
  private selected: number | null = null;

  constructor(private w: World, private redraw: () => void) {}

  render(): HTMLElement {
    const w = this.w;
    const groups = aliveGroups(w).filter((g) => g.members.some((m) => knownGroups(w, m).includes(g)));
    const placed = new Set(groups.flatMap((g) => g.members.filter((m) => knownGroups(w, m).includes(g))));
    const unplaced = w.people.filter((p) => p.id !== PLAYER && w.know.seen[p.id] && !placed.has(p.id));
    return h(
      'div',
      { class: 'k-panel' },
      h('h3', null, 'What you know'),
      this.selected !== null ? this.detail(this.selected) : null,
      groups.length ? null : h('p', { class: 'muted' }, 'No groups yet. Talk to people to find out who’s in what.'),
      ...groups.map((g) => {
        const isOpen = this.open.has(g.id);
        const known = g.members.filter((m) => knownGroups(w, m).includes(g));
        const inside = g.members.includes(PLAYER);
        const rows: HTMLElement[] = [];
        known.forEach((m, i) => {
          const above = known[i - 1];
          if (!inside && above !== undefined && !w.know.order[orderKey(g.id, above, m)]) rows.push(h('div', { class: 'k-gap' }, 'haven’t seen these two together: order unknown'));
          rows.push(
            h(
              'div',
              { class: 'k-member', onclick: () => ((this.selected = m), this.redraw()) },
              h('span', { class: 'k-rank' }, `${inside ? `#${rankOf(g, m)}` : ''}${knownHead(w, g, m) ? ' 👑' : ''}`),
              nameTag(w, m),
              m === PLAYER ? null : personalityChip(w, m),
              m === PLAYER ? null : heartBar(w, m),
            ),
          );
        });
        if (!inside) rows.push(h('div', { class: 'k-more' }, 'Highest first, among the ones you know. There may be others you haven’t met.'));
        return h(
          'div',
          { class: `k-group${isOpen ? ' open' : ''}` },
          h(
            'button',
            { class: 'k-head', onclick: () => (isOpen ? this.open.delete(g.id) : this.open.add(g.id), this.redraw()) },
            h('span', { class: 'k-dot', style: `background:${PALETTE[g.color]}` }),
            h('span', { class: 'k-name' }, g.name),
            g.members.includes(PLAYER) ? h('span', { class: 'k-you' }, rankOf(g, PLAYER) === 1 ? 'you lead it' : `you're #${rankOf(g, PLAYER)}`) : null,
            h('span', { class: 'k-count' }, `${known.filter((m) => m !== PLAYER).length} known`),
            h('span', { class: 'k-caret' }, isOpen ? '▾' : '▸'),
          ),
          isOpen
            ? h('div', { class: 'k-members' }, ...rows)
            : null,
        );
      }),
      unplaced.length
        ? h(
            'div',
            { class: 'k-seen' },
            h('h4', null, 'Seen around, not placed yet'),
            ...unplaced.map((p) => h('div', { class: 'k-member', onclick: () => ((this.selected = p.id), this.redraw()) }, nameTag(w, p.id), clothes(w, p.id))),
          )
        : null,
    );
  }

  /** Everything you know about one person: all their groups and ranks, personality, clothes, and traits. */
  private detail(p: number): HTMLElement {
    const w = this.w;
    const known = w.know.traits[p];
    const t = w.people[p].traits;
    const history = w.know.met[p] ? w.changes.filter((c) => c.person === p).slice(-5) : [];
    return h(
      'div',
      { class: 'k-detail' },
      h('button', { class: 'k-close', onclick: () => ((this.selected = null), this.redraw()) }, '×'),
      summary(w, p),
      p === PLAYER
        ? null
        : h(
            'div',
            { class: 'k-traits' },
            ...TRAIT_ORDER.map((k) => h('span', { class: known.includes(k) ? 'trait' : 'trait unknown' }, TRAIT_TEXT[k](known.includes(k) ? t[k] : '?'))),
          ),
      knownGroups(w, p).length ? null : h('p', { class: 'muted' }, 'You don’t know their groups yet. You’ll see who they belong with when you meet them with others from their group.'),
      history.length ? h('ul', { class: 'k-history' }, ...history.map((c) => h('li', null, `${c.delta > 0 ? '+' : ''}${Math.round(c.delta)} ${c.cause}`))) : null,
    );
  }
}
