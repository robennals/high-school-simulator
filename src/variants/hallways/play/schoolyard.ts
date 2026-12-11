/**
 * The schoolyard for one period: the clusters standing around, and you, walking with the arrow keys or
 * WASD (or click somewhere to walk there). Near a cluster, a panel sums up who's in it and in the other
 * clusters close by; walk up to one and press Space to talk to them.
 */
import { h } from '../../../game/ui';
import type { Period } from '../world/day';
import { PLAYER, type World } from '../world/types';
import { drawPerson, summary } from './people';

const W = 900;
const H = 560;
const SPEED = 200;
/** How close you must be to a cluster's middle to talk to it. */
const TALK_RANGE = 70;
/** Clusters within this distance are summed up in the panel. */
const NEAR_RANGE = 260;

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

    /** The panel: clusters close by, nearest first, each summed up person by person. */
    const updateNear = () => {
      const { best, dist } = closest();
      const close = groups
        .map((g, i) => ({ i, d: Math.hypot(g.center[0] - me.x, g.center[1] - me.y) }))
        .filter((x) => x.d <= NEAR_RANGE)
        .sort((a, b) => a.d - b.d);
      const canTalk = best >= 0 && dist <= TALK_RANGE;
      const key = `${close.map((c) => c.i).join(',')}|${canTalk}`;
      if (key === nearKey) return;
      nearKey = key;
      hint.textContent = canTalk ? (w.energy > 0 ? 'Press Space to talk to them' : 'You’re out of energy for today') : 'Walk up to a group (arrow keys, WASD, or click). Press Space to talk.';
      hint.className = `y-hint${canTalk ? ' ready' : ''}`;
      near.replaceChildren(
        ...close.map(({ i }) =>
          h(
            'div',
            { class: `y-cluster${i === best && canTalk ? ' ready' : ''}` },
            h('div', { class: 'y-cluster-title' }, i === best && canTalk ? 'Right here' : 'Nearby'),
            ...period.clusters[period.shown[i]].map((p) => summary(w, p)),
          ),
        ),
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
      ctx.fillStyle = '#1d2433';
      ctx.font = 'bold 12px Trebuchet MS, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('You', me.x, me.y - 50);
      for (const f of figures) {
        if (f.p === PLAYER || Math.hypot(f.x - me.x, f.y - me.y) > 140) continue;
        ctx.font = '11px Trebuchet MS, sans-serif';
        ctx.fillText(w.people[f.p].name.split(' ')[0], f.x, f.y - 50);
      }
      updateNear();
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  });
}
