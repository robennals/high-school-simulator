/**
 * The schoolyard for one period: the clusters standing around, and you, walking with the arrow keys or
 * WASD (or click somewhere to walk there). From a distance you only see what people look like, except for
 * people you've met, whom you'd recognise anywhere (friends most of all). Close to a cluster, a panel sums up who's in it; walk up
 * to one and press Space to talk to them.
 */
import { h } from '../../../game/ui';
import type { Period } from '../world/day';
import { like } from '../world/liking';
import { FRIEND_AT } from '../world/standing';
import { PLAYER, type World } from '../world/types';
import { drawPerson, summary } from './people';

const W = 900;
const H = 560;
const SPEED = 200;
/** How close you must be to a cluster's middle to talk to it. */
const TALK_RANGE = 70;
/** Closer than this to a cluster's middle, you can make out who's there and the panel sums them up. */
const SEE_RANGE = 140;
const FRIEND_PINK = '#e05297';
const MET_BLUE = '#3d7bd9';

/** A filled name tag over someone's head. */
function nameTag(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string): void {
  ctx.font = 'bold 11px Trebuchet MS, sans-serif';
  const wd = ctx.measureText(text).width + 10;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x - wd / 2, y - 8, wd, 16, 6);
  ctx.fill();
  ctx.fillStyle = 'white';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
  ctx.textBaseline = 'alphabetic';
}

interface Place {
  name: string;
  floor: string;
  draw: (ctx: CanvasRenderingContext2D) => void;
}

/** Where each period happens: before school on the front steps, lunch in the cafeteria, after school on the quad. */
const PLACES: Place[] = [
  {
    name: 'The front steps',
    floor: '#cfd6de',
    draw: (ctx) => {
      ctx.fillStyle = '#b9c2cc';
      for (let i = 0; i < 4; i++) ctx.fillRect(0, i * 22, W, 14);
      ctx.fillStyle = '#8fb573';
      ctx.fillRect(0, H - 60, W, 60);
      tree(ctx, 60, H - 30);
      tree(ctx, W - 60, H - 30);
    },
  },
  {
    name: 'The cafeteria',
    floor: '#efe6d4',
    draw: (ctx) => {
      ctx.strokeStyle = 'rgba(0,0,0,0.05)';
      for (let x = 0; x < W; x += 40) for (let y = 0; y < H; y += 40) ctx.strokeRect(x, y, 40, 40);
      ctx.fillStyle = '#c99a62';
      for (const [x, y] of [[150, 140], [450, 110], [750, 140], [150, 420], [750, 420]]) {
        ctx.fillRect(x - 60, y - 12, 120, 24);
      }
      ctx.fillStyle = '#9aa7b3';
      ctx.fillRect(W / 2 - 120, H - 40, 240, 40);
    },
  },
  {
    name: 'The quad',
    floor: '#a9cf8a',
    draw: (ctx) => {
      ctx.fillStyle = '#d9cda8';
      ctx.fillRect(W / 2 - 30, 0, 60, H);
      ctx.fillRect(0, H / 2 - 25, W, 50);
      for (const [x, y] of [[80, 70], [820, 70], [80, 490], [820, 490], [300, 60], [600, 500]]) tree(ctx, x, y);
    },
  },
];

function tree(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.fillStyle = '#7a5a3a';
  ctx.fillRect(x - 4, y - 6, 8, 16);
  ctx.fillStyle = '#4f8f46';
  ctx.beginPath();
  ctx.arc(x, y - 18, 20, 0, Math.PI * 2);
  ctx.fill();
}

/** Spots clusters can stand at, spread around the yard. */
const SPOTS: [number, number][] = [
  [170, 190], [450, 200], [730, 190], [250, 370], [650, 370], [450, 330], [130, 300], [770, 300],
];

/** Where each person stands: around their cluster's spot. */
function layout(w: World, period: Period): { center: [number, number]; at: Map<number, [number, number]> }[] {
  const spots = w.rng.shuffle([...SPOTS]);
  return period.shown.map((ci, k) => {
    const [cx, cy] = spots[k % spots.length];
    const members = period.clusters[ci];
    const at = new Map<number, [number, number]>();
    members.forEach((p, i) => {
      const a = (i / members.length) * Math.PI * 2 + 0.6;
      at.set(p, [cx + Math.cos(a) * 30, cy + Math.sin(a) * 20]);
    });
    return { center: [cx, cy], at };
  });
}

/**
 * Walk the yard until the player talks to a cluster (its index into `period.clusters`) or waits for the
 * bell (null).
 */
export function walk(stage: HTMLElement, w: World, period: Period): Promise<number | null> {
  return new Promise((resolve) => {
    const groups = layout(w, period);
    const place = PLACES[w.period % PLACES.length];
    const canvas = h('canvas', { class: 'y-canvas' });
    canvas.width = W;
    canvas.height = H;
    // Where each group stands, for the browser check to walk to.
    canvas.dataset.spots = JSON.stringify(groups.map((g) => g.center));
    const hint = h('div', { class: 'y-hint' });
    const near = h('div', { class: 'y-near' });
    const wait = h('button', { class: 'y-wait', onclick: () => finish(null) }, w.energy > 0 ? 'Wait for the bell' : 'Too tired: wait for the bell');
    stage.replaceChildren(h('div', { class: 'y-title' }, place.name), canvas, hint, wait, near);
    const ctx = canvas.getContext('2d')!;

    const me = { x: W / 2, y: H - 40 };
    let target: { x: number; y: number } | null = null;
    const keys = new Set<string>();
    let last = performance.now();
    let frame = 0;
    let nearKey = '';
    let done = false;
    const friends = new Set(period.clusters.flat().filter((p) => p !== PLAYER && w.know.met[p] && like(w, p, PLAYER) >= FRIEND_AT));

    const closest = () => {
      let best = -1;
      let dist = Infinity;
      groups.forEach((g, i) => {
        const d = Math.hypot(g.center[0] - me.x, g.center[1] - me.y);
        if (d < dist) [best, dist] = [i, d];
      });
      return { best, dist };
    };

    const finish = (result: number | null) => {
      if (done) return;
      done = true;
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      resolve(result);
    };

    const talk = () => {
      const { best, dist } = closest();
      if (best >= 0 && dist <= TALK_RANGE && w.energy > 0) finish(period.shown[best]);
    };

    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        talk();
        return;
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
        e.preventDefault();
        keys.add(e.code);
        target = null;
      }
    };
    const up = (e: KeyboardEvent) => keys.delete(e.code);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    canvas.addEventListener('click', (e) => {
      const r = canvas.getBoundingClientRect();
      target = { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    });

    /** The panel: once you're close to a cluster, everyone in it, summed up person by person. */
    const updateNear = () => {
      const { best, dist } = closest();
      const seen = best >= 0 && dist <= SEE_RANGE;
      const canTalk = best >= 0 && dist <= TALK_RANGE;
      const key = `${seen ? best : -1}|${canTalk}`;
      if (key === nearKey) return;
      nearKey = key;
      hint.textContent = canTalk ? (w.energy > 0 ? 'Press Space to talk to them' : 'You’re out of energy for today') : 'Walk up to a group (arrow keys, WASD, or click). Press Space to talk.';
      hint.className = `y-hint${canTalk ? ' ready' : ''}`;
      near.replaceChildren(
        seen
          ? h(
              'div',
              { class: `y-cluster${canTalk ? ' ready' : ''}` },
              h('div', { class: 'y-cluster-title' }, canTalk ? 'Right here' : 'Just ahead'),
              ...period.clusters[period.shown[best]].map((p) => summary(w, p)),
            )
          : '',
      );
    };

    const step = (now: number) => {
      if (done) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      let dx = 0;
      let dy = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) dx -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) dx += 1;
      if (keys.has('ArrowUp') || keys.has('KeyW')) dy -= 1;
      if (keys.has('ArrowDown') || keys.has('KeyS')) dy += 1;
      if (target && !dx && !dy) {
        const tx = target.x - me.x;
        const ty = target.y - me.y;
        const d = Math.hypot(tx, ty);
        if (d < 4) target = null;
        else [dx, dy] = [tx / d, ty / d];
      }
      const len = Math.hypot(dx, dy) || 1;
      me.x = Math.min(W - 15, Math.max(15, me.x + (dx / len) * SPEED * dt));
      me.y = Math.min(H - 5, Math.max(50, me.y + (dy / len) * SPEED * dt));

      ctx.fillStyle = place.floor;
      ctx.fillRect(0, 0, W, H);
      place.draw(ctx);
      const { best, dist } = closest();
      // Everyone, drawn back to front so nearer people overlap farther ones.
      const figures: { p: number; x: number; y: number; ring: boolean }[] = [];
      groups.forEach((g, i) => g.at.forEach(([x, y], p) => figures.push({ p, x, y, ring: i === best && dist <= TALK_RANGE })));
      figures.push({ p: PLAYER, x: me.x, y: me.y, ring: false });
      figures.sort((a, b) => a.y - b.y);
      for (const f of figures) drawPerson(ctx, w, f.p, f.x, f.y, 1, f.ring);
      ctx.textAlign = 'center';
      for (const f of figures) {
        if (f.p === PLAYER) continue;
        const first = w.people[f.p].name.split(' ')[0];
        if (w.know.met[f.p]) {
          // People you've met you'd recognise across the room: a ring at their feet and a name tag.
          // Friends get a pink one with a heart.
          const friend = friends.has(f.p);
          ctx.strokeStyle = friend ? FRIEND_PINK : MET_BLUE;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(f.x, f.y, 13, 5, 0, 0, Math.PI * 2);
          ctx.stroke();
          nameTag(ctx, friend ? `♥ ${first}` : first, f.x, f.y - 56, friend ? FRIEND_PINK : MET_BLUE);
        } else if (Math.hypot(f.x - me.x, f.y - me.y) <= SEE_RANGE) {
          // Up close you can make out who a stranger is, but they don't stand out.
          ctx.fillStyle = 'rgba(29,36,51,0.6)';
          ctx.font = 'italic 11px Trebuchet MS, sans-serif';
          ctx.fillText(first, f.x, f.y - 50);
        }
      }
      ctx.fillStyle = '#1d2433';
      ctx.font = 'bold 12px Trebuchet MS, sans-serif';
      ctx.fillText('You', me.x, me.y - 50);
      updateNear();
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  });
}
