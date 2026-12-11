/**
 * The social map of what the player knows: only people they've seen are on it. A node is grey until the
 * player learns someone's groups (by meeting them), then takes its group's colour, grows with rank, and
 * wears a ring for how much they like the player. Lines are friendships the player has seen. Laid out by a small
 * force layout written for this (there are only a few dozen people).
 */
import { like } from '../world/liking';
import { aliveGroups, isRival, rankOf } from '../world/rank';
import { PLAYER, type Group, type World } from '../world/types';

export const PALETTE = ['#e4572e', '#3d7bd9', '#2f9e6e', '#d99a1e', '#8e5bd6', '#e05297', '#17a2b8', '#7a6a4f'];
const GREY = '#c9ced6';
const W = 600;
const H = 520;
const SVG = 'http://www.w3.org/2000/svg';

type Point = { x: number; y: number };

/** Groups the player has seen this person in. */
export function knownGroups(w: World, p: number): Group[] {
  return aliveGroups(w).filter((g) => g.members.includes(p) && (p === PLAYER || w.know.groups[`${p}:${g.id}`]));
}

/** Node positions, kept between drawings so the map moves smoothly as it changes. */
export class Layout {
  private pos = new Map<number, Point>();

  place(w: World): Map<number, Point> {
    // Groups the player knows anything about sit in a ring; people known only by name wait around the
    // edge, like faces in the crowd, until the player learns their groups.
    const known = w.people.filter((p) => w.know.seen[p.id]);
    const groups = aliveGroups(w).filter((g) => known.some((p) => knownGroups(w, p.id).includes(g)));
    const spread = groups.length > 1 ? 0.27 : 0;
    const anchorOf = new Map<number, Point>();
    groups.forEach((g, i) => {
      const a = (i / groups.length) * Math.PI * 2 - Math.PI / 2;
      anchorOf.set(g.id, { x: W / 2 + Math.cos(a) * W * spread, y: H / 2 + Math.sin(a) * H * spread });
    });
    const faces = known.filter((p) => p.id !== PLAYER && !knownGroups(w, p.id).length);
    const anchors = new Map<number, Point>();
    for (const p of known) {
      const gs = knownGroups(w, p.id);
      const angle = (p.id * 2.399) % (Math.PI * 2);
      const face = faces.indexOf(p);
      if (p.id === PLAYER && !gs.length) anchors.set(p.id, { x: W / 2, y: H / 2 });
      else if (face >= 0) {
        const a = (face / faces.length) * Math.PI * 2;
        anchors.set(p.id, { x: W / 2 + Math.cos(a) * W * 0.43, y: H / 2 + Math.sin(a) * H * 0.41 });
      } else {
        const pts = gs.map((g) => anchorOf.get(g.id)!);
        anchors.set(p.id, { x: pts.reduce((t, q) => t + q.x, 0) / pts.length, y: pts.reduce((t, q) => t + q.y, 0) / pts.length });
      }
      if (!this.pos.has(p.id)) {
        const a = anchors.get(p.id)!;
        this.pos.set(p.id, { x: a.x + Math.cos(angle * 7) * 20, y: a.y + Math.sin(angle * 7) * 20 });
      }
    }
    const ids = known.map((p) => p.id);
    for (let it = 0; it < 120; it++) {
      for (const id of ids) {
        const p = this.pos.get(id)!;
        const a = anchors.get(id)!;
        p.x += (a.x - p.x) * 0.04;
        p.y += (a.y - p.y) * 0.04;
      }
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          const p = this.pos.get(ids[i])!;
          const q = this.pos.get(ids[j])!;
          const dx = q.x - p.x;
          const dy = q.y - p.y;
          const d = Math.hypot(dx, dy) || 0.01;
          if (d > 44) continue;
          const push = (44 - d) / 2 / d;
          p.x -= dx * push;
          p.y -= dy * push;
          q.x += dx * push;
          q.y += dy * push;
        }
      }
      for (const id of ids) {
        const p = this.pos.get(id)!;
        p.x = Math.min(W - 24, Math.max(24, p.x));
        p.y = Math.min(H - 24, Math.max(30, p.y));
      }
    }
    return this.pos;
  }
}

function node<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, text?: string): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  if (text !== undefined) el.textContent = text;
  return el;
}

/**
 * Draw the map. `drift` is each person's change in liking for the player this week that happened out of
 * sight (shown as a small arrow). Clicking a node calls `onPick`.
 */
export function drawMap(w: World, layout: Layout, drift: Map<number, number>, selected: number | null, onPick: (id: number) => void): SVGSVGElement {
  const pos = layout.place(w);
  const svg = node('svg', { viewBox: `0 0 ${W} ${H}`, class: 'circles-map' });
  for (const g of aliveGroups(w)) {
    // The outline follows the members whose main known group this is, so people in two groups don't stretch it.
    const inIt = g.members.filter((m) => knownGroups(w, m).includes(g));
    const mainly = inIt.filter((m) => knownGroups(w, m)[0] === g);
    const known = mainly.length ? mainly : inIt;
    if (!known.length) continue;
    const cx = known.reduce((t, m) => t + pos.get(m)!.x, 0) / known.length;
    const cy = known.reduce((t, m) => t + pos.get(m)!.y, 0) / known.length;
    const r = Math.max(36, ...known.map((m) => Math.hypot(pos.get(m)!.x - cx, pos.get(m)!.y - cy) + 30));
    svg.append(node('circle', { cx, cy, r, fill: PALETTE[g.color], 'fill-opacity': 0.08, stroke: PALETTE[g.color], 'stroke-opacity': 0.35, 'stroke-dasharray': '6 4' }));
    svg.append(node('text', { x: cx, y: cy - r - 6, 'text-anchor': 'middle', class: 'group-label', fill: PALETTE[g.color] }, g.name));
  }
  for (const [key, strength] of Object.entries(w.know.ties)) {
    const [a, b] = key.split(':').map(Number);
    const p = pos.get(a)!;
    const q = pos.get(b)!;
    svg.append(node('line', { x1: p.x, y1: p.y, x2: q.x, y2: q.y, stroke: '#8a8f99', 'stroke-opacity': 0.5, 'stroke-width': Math.min(5, 0.5 + strength / 8) }));
  }
  for (const person of w.people) {
    const id = person.id;
    if (!w.know.seen[id]) continue;
    const { x, y } = pos.get(id)!;
    const gs = knownGroups(w, id);
    const top = gs.map((g) => 1 - (rankOf(g, id) - 1) / g.members.length).reduce((a, b) => Math.max(a, b), 0);
    const r = 7 + 8 * top;
    const el = node('g', { class: `map-node${selected === id ? ' selected' : ''}`, transform: `translate(${x},${y})` });
    el.addEventListener('click', () => onPick(id));
    if (w.know.met[id] && id !== PLAYER) {
      const h = like(w, id, PLAYER);
      el.append(node('circle', { r: r + 4, fill: 'none', stroke: h >= 0 ? '#2f9e6e' : '#d9483b', 'stroke-width': 1 + Math.min(5, Math.abs(h) / 20) }));
    }
    el.append(node('circle', { r, fill: gs.length ? PALETTE[gs[0].color] : GREY, stroke: id === PLAYER ? '#1d2433' : 'white', 'stroke-width': id === PLAYER ? 3 : 1.5 }));
    if (gs.length > 1) el.append(node('circle', { r: r * 0.45, fill: PALETTE[gs[1].color] }));
    el.append(node('text', { y: r + 13, 'text-anchor': 'middle', class: 'node-label' }, id === PLAYER ? 'You' : person.name.split(' ')[0]));
    if (gs.some((g) => g.members[0] === id)) el.append(node('text', { y: -r - 3, 'text-anchor': 'middle', class: 'crown' }, '👑'));
    else if (gs.some((g) => isRival(w, g, id))) el.append(node('text', { x: r, y: -r, class: 'rival' }, '!'));
    const d = drift.get(id) ?? 0;
    if (Math.abs(d) >= 1 && w.know.met[id]) el.append(node('text', { x: -r - 4, y: -r + 4, 'text-anchor': 'end', class: d > 0 ? 'drift up' : 'drift down' }, d > 0 ? '▲' : '▼'));
    svg.append(el);
  }
  return svg;
}
