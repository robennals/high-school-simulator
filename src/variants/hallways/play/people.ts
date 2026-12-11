/**
 * How a person shows up anywhere on screen. Each is summed up by their name, whether they're a boy or a
 * girl, a personality chip (once you know it), each group they're in with their rank (once you know it),
 * and their clothes. Also: drawing a person as a little figure, for the schoolyard and conversations.
 */
import { HAIR, SKIN } from '../../../game/scene';
import { h } from '../../../game/ui';
import { like } from '../world/liking';
import { LOOK_COLOR, LOOK_LABEL, personality } from '../world/looks';
import { aliveGroups, rankOf } from '../world/rank';
import { PLAYER, type Group, type World } from '../world/types';

export const PALETTE = ['#e4572e', '#3d7bd9', '#2f9e6e', '#d99a1e', '#8e5bd6', '#e05297', '#17a2b8', '#7a6a4f'];

const css = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

/** Groups the player knows this person is in. */
export function knownGroups(w: World, p: number): Group[] {
  return aliveGroups(w).filter((g) => g.members.includes(p) && (p === PLAYER || w.know.groups[`${p}:${g.id}`]));
}

/** How much they like the player, or null until the player has met them. */
export function shownLike(w: World, p: number): number | null {
  return w.know.met[p] ? Math.round(like(w, p, PLAYER)) : null;
}

/** The person's name, and whether they're a boy or a girl. */
export function nameTag(w: World, p: number): HTMLElement {
  if (p === PLAYER) return h('span', { class: 'p-name' }, 'You');
  const person = w.people[p];
  const boy = person.gender === 'boy';
  return h('span', { class: 'p-name' }, person.name, h('span', { class: `p-gender ${boy ? 'boy' : 'girl'}` }, boy ? 'he' : 'she'));
}

/** Whether the player knows this person leads this group. */
export function knownHead(w: World, g: Group, p: number): boolean {
  return g.members[0] === p && (g.members.includes(PLAYER) || !!w.know.heads[`${p}:${g.id}`]);
}

/**
 * A group chip: the group's name, with the person's rank in it if the player is in the group too (and so
 * knows everyone in it), and a crown if the player knows they lead it.
 */
export function groupChip(w: World, g: Group, p: number): HTMLElement {
  const rank = g.members.includes(PLAYER) ? ` #${rankOf(g, p)}` : '';
  return h('span', { class: 'p-chip', style: `background:${PALETTE[g.color]}` }, `${g.name}${rank}${knownHead(w, g, p) ? ' 👑' : ''}`);
}

export function personalityChip(w: World, p: number): HTMLElement | null {
  const label = personality(w.people[p], w.know.traits[p]);
  return label ? h('span', { class: 'p-personality' }, label) : null;
}

/** Their clothes (a colour swatch and the style), and any conversation starter. */
export function clothes(w: World, p: number): HTMLElement {
  const person = w.people[p];
  return h(
    'span',
    { class: 'p-clothes' },
    h('span', { class: 'p-swatch', style: `background:${LOOK_COLOR[person.look]}` }),
    `${LOOK_LABEL[person.look]} clothes`,
    person.prop ? h('span', { class: 'p-prop' }, ` · 💬 ${person.prop}`) : null,
  );
}

/** A small ♥ bar from −100 to 100, filled from the middle; "?" until you've met them. */
/**
 * How much someone likes you, as a bar that runs left (dislike) or right (like) from the middle. Given
 * `from`, the bar starts there and slides to the current value.
 */
export function heartBar(w: World, p: number, wide = false, from?: number): HTMLElement {
  const v = shownLike(w, p);
  if (v === null) return h('span', { class: 'p-heart unknown' }, '♥ ?');
  const place = (x: number) => {
    const pct = Math.min(50, Math.abs(x) / 2);
    return x >= 0 ? `left:50%;width:${pct}%` : `left:${50 - pct}%;width:${pct}%`;
  };
  const fill = h('span', { class: `p-fill ${v >= 0 ? 'pos' : 'neg'}`, style: place(from ?? v) });
  if (from !== undefined && from !== v) requestAnimationFrame(() => requestAnimationFrame(() => fill.setAttribute('style', place(v))));
  return h(
    'span',
    { class: `p-heart${wide ? ' wide' : ''}` },
    h('span', { class: 'p-bar' }, fill),
    h('span', { class: `p-num ${v >= 0 ? 'pos' : 'neg'}` }, `${v > 0 ? '+' : ''}${v}`),
  );
}

export function summary(w: World, p: number, onClick?: () => void): HTMLElement {
  return h(
    'div',
    { class: `p-summary${onClick ? ' clickable' : ''}`, onclick: onClick },
    h('div', { class: 'p-line' }, nameTag(w, p), personalityChip(w, p), heartBar(w, p)),
    h('div', { class: 'p-line' }, ...knownGroups(w, p).map((g) => groupChip(w, g, p)), clothes(w, p)),
  );
}

/** Draw a person as a little figure standing at (x, y): their feet. Girls have longer hair. */
export function drawPerson(ctx: CanvasRenderingContext2D, w: World, p: number, x: number, y: number, scale = 1, highlight = false): void {
  const person = w.people[p];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 11, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs, body (the shirt shows their clothes), head, hair.
  ctx.fillStyle = '#3a3f4b';
  ctx.fillRect(-6, -10, 5, 10);
  ctx.fillRect(1, -10, 5, 10);
  ctx.fillStyle = LOOK_COLOR[person.look];
  roundRect(ctx, -9, -28, 18, 19, 5);
  ctx.fill();
  const hair = css(HAIR[person.hair % HAIR.length]);
  if (person.gender === 'girl') {
    ctx.fillStyle = hair;
    roundRect(ctx, -10, -42, 20, 20, 6);
    ctx.fill();
  }
  ctx.fillStyle = css(SKIN[person.skin % SKIN.length]);
  ctx.beginPath();
  ctx.arc(0, -36, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(0, -38, 9, Math.PI, Math.PI * 2);
  ctx.fill();
  if (highlight) {
    ctx.strokeStyle = '#ffd43b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, wd: number, ht: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + wd, y, x + wd, y + ht, r);
  ctx.arcTo(x + wd, y + ht, x, y + ht, r);
  ctx.arcTo(x, y + ht, x, y, r);
  ctx.arcTo(x, y, x + wd, y, r);
  ctx.closePath();
}

/** A person standing at full height on their own canvas, for the conversation arena. */
export function figure(w: World, p: number, scale: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const [wd, ht] = [30 * scale, 54 * scale];
  c.width = wd * 2;
  c.height = ht * 2;
  c.style.width = `${wd}px`;
  c.style.height = `${ht}px`;
  const ctx = c.getContext('2d');
  if (ctx) drawPerson(ctx, w, p, wd, (ht - 3) * 2, scale * 2);
  return c;
}
