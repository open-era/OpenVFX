import { defineEffect, keys, TAU, type Fx, type Vec2 } from '../../core/index.ts';
import { gnatCluster, litWindow, windowHalo, windowRim } from '../../shapes/gnats-window-edge.ts';

type Param = 'count' | 'windowSize' | 'gnatSize' | 'spread' | 'laps' | 'dart' | 'frame' | 'spill';

const PERIOD = 3;

interface Pt {
  x: number;
  y: number;
}

function roundRectPerimeter(a: number, b: number, r: number): number {
  return 4 * (a - r) + 4 * (b - r) + 2 * Math.PI * r;
}

/** Point on a rounded rectangle, walking clockwise along its perimeter from the top-left corner. */
function roundRectPoint(a: number, b: number, r: number, s: number): Pt {
  const total = roundRectPerimeter(a, b, r);
  let t = ((s % total) + total) % total;
  const sa = 2 * (a - r);
  const sb = 2 * (b - r);
  const arc = Math.PI * r / 2;
  if (t < sa) return { x: -(a - r) + t, y: b };
  t -= sa;
  if (t < arc) {
    const g = Math.PI / 2 - t / r;
    return { x: (a - r) + r * Math.cos(g), y: (b - r) + r * Math.sin(g) };
  }
  t -= arc;
  if (t < sb) return { x: a, y: (b - r) - t };
  t -= sb;
  if (t < arc) {
    const g = -t / r;
    return { x: (a - r) + r * Math.cos(g), y: -(b - r) + r * Math.sin(g) };
  }
  t -= arc;
  if (t < sa) return { x: (a - r) - t, y: -b };
  t -= sa;
  if (t < arc) {
    const g = -Math.PI / 2 - t / r;
    return { x: -(a - r) + r * Math.cos(g), y: -(b - r) + r * Math.sin(g) };
  }
  t -= arc;
  if (t < sb) return { x: -a, y: -(b - r) + t };
  t -= sb;
  const g = Math.PI - t / r;
  return { x: -(a - r) + r * Math.cos(g), y: (b - r) + r * Math.sin(g) };
}

/** A point on the rounded-rectangle orbit, pushed `offset` outward along its normal. */
function rimPoint(a: number, b: number, r: number, s: number, offset: number): Vec2 {
  const c = roundRectPoint(a, b, r, s);
  const e = 0.01;
  const p1 = roundRectPoint(a, b, r, s - e);
  const p2 = roundRectPoint(a, b, r, s + e);
  let tx = p2.x - p1.x;
  let ty = p2.y - p1.y;
  const len = Math.hypot(tx, ty) || 1;
  tx /= len;
  ty /= len;
  return [c.x - ty * offset, c.y + tx * offset];
}

function scene(fx: Fx<Param>, calm: boolean) {
  const { count, windowSize, gnatSize, spread, laps, dart, frame, spill } = fx.p;
  const rand = fx.rand;
  const ws = windowSize;
  const vanish = { size: keys([0, 1], [0.62, 0], [1, 0]) };

  const winW = 1.32 * ws;
  const winH = 1.08 * ws;
  const haloScale = 1 + 0.35 * spill;

  // Light spilling around the lit window.
  fx.shape(windowHalo, {
    name: 'halo', size: [winW * haloScale, winH * haloScale], color: 'primary', color2: 'accent', color3: 'primary',
    glow: 0.55, close: vanish, p: { fit: 1 / haloScale },
  });

  // The bright sash window itself: glowing panes, cross muntin, sill.
  fx.shape(litWindow, {
    name: 'window', size: [winW, winH], color: 'primary', color2: 'core', color3: 'secondary',
    glow: 0.12, close: vanish, p: { frame },
  });

  // The hot lit rim hugging every pane edge and spilling onto the sash.
  fx.shape(windowRim, {
    name: 'rim', size: [winW, winH], color: 'accent', color2: 'core', color3: 'primary',
    glow: 0.5, close: vanish, p: { power: 1 },
  });

  // Gnats circling the lit perimeter in tight darting groups of three.
  const groups = Math.max(1, Math.round(count * Math.sqrt(fx.intensity) / 3 * (calm ? 0.7 : 1)));
  const a = 1.24 * ws;
  const b = 1.0 * ws;
  const r = 0.30 * ws;
  const total = roundRectPerimeter(a, b, r);
  const clusterR = gnatSize * 4.35;
  const turn = calm ? 1 : Math.max(1, Math.round(laps));
  const dartAmt = dart * (calm ? 0.16 : 1);
  const wander = spread * (calm ? 0.35 : 1);
  const baseAngle = rand.angle();

  for (let i = 0; i < groups; i++) {
    const s0 = total * ((i + rand.range(0.12, 0.88)) / groups);
    const ph = rand.angle();
    const ph2 = rand.angle();
    const warp = 0.05 * dartAmt;
    const sAt = (u: number) => s0 + total * (turn * u + warp * (Math.sin(TAU * u + ph) + 0.4 * Math.sin(2 * TAU * u + ph2)));
    const offAt = (u: number) => wander * (0.55 * Math.sin(TAU * u + ph2) + 0.35 * Math.sin(2 * TAU * u + ph));
    const center = (u: number): Vec2 => rimPoint(a, b, r, sAt(u), offAt(u));

    const p: Record<string, (u: number) => number> = {};
    for (let j = 0; j < 3; j++) {
      const base = baseAngle + i * 2.3 + j * TAU / 3;
      const bx = 0.17 * Math.cos(base);
      const by = 0.17 * Math.sin(base);
      const k1 = 3 + ((i + j) % 3);
      const k2 = k1 + 2;
      const p1 = rand.angle();
      const p2 = rand.angle();
      const amp1 = 0.20 * dartAmt;
      const amp2 = 0.10 * dartAmt;
      const local = (u: number): Vec2 => [
        bx + amp1 * Math.sin(TAU * k1 * u + p1) + amp2 * Math.sin(TAU * k2 * u + p2),
        by + amp1 * Math.cos(TAU * (k1 + 1) * u + p1 * 1.3) + amp2 * Math.cos(TAU * k2 * u + p2 * 1.7),
      ];
      const place = (u: number): Vec2 => {
        const c = center(u);
        const l = local(u);
        return [c[0] + l[0] * clusterR, c[1] + l[1] * clusterR];
      };
      const heading = (u: number): number => {
        const e = 0.0015;
        const fwd = place(u + e);
        const back = place(u - e);
        return Math.atan2(fwd[1] - back[1], fwd[0] - back[0]);
      };
      const beats = calm ? 3 : 9 + ((i + j) % 5);
      const beatPhase = rand.angle();
      const n = j + 1;
      p[`x${n}`] = (u) => local(u)[0];
      p[`y${n}`] = (u) => local(u)[1];
      p[`a${n}`] = heading;
      p[`w${n}`] = (u) => 0.5 + 0.5 * Math.sin(TAU * beats * u + beatPhase);
    }
    fx.shape(gnatCluster, {
      name: 'gnats', size: clusterR, pos: center, color: 'accent', color2: 'core', color3: 'secondary',
      glow: 0.25, close: vanish, p,
    });
  }

  fx.sound('hum', { loop: true, volume: calm ? 0.05 : 0.09, pitch: 1.7 });
}

export default defineEffect({
  id: 'ambient.gnats-window-edge',
  title: 'Gnats circling bright window edges',
  category: 'ambient',
  use: 'Place at the centre of a lit window at night or dusk for gnats circling its bright edges.',
  find: {
    en: ['gnats circling bright window edges', 'midges around lit window', 'insects swarming bright window', 'bugs circling window light', 'gnats around a window pane'],
    zh: ['飞虫绕着亮窗户边缘飞', '蚊蚋绕亮窗', '飞虫围窗灯', '窗边的飞虫群', '小飞虫绕窗框'],
  },
  kind: 'flock',
  objects: ['window'],
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.5,
  extent: 1.85,
  extentMax: 2.6,
  params: {
    count: { default: 15, min: 6, max: 24, about: 'Number of gnats in the swarm, rounded to the nearest group of three.' },
    windowSize: { default: 1, min: 0.72, max: 1.26, about: 'Size of the window, from its sash to its glow.' },
    gnatSize: { default: 0.08, min: 0.052, max: 0.11, about: 'Half-length of one gnat in units.' },
    spread: { default: 0.22, min: 0.06, max: 0.4, about: 'How far the swarm strays off the lit rim, in units.' },
    laps: { default: 1, min: 1, max: 3, about: 'Laps each group makes around the window per loop, rounded to a whole number.' },
    dart: { default: 1, min: 0.25, max: 1.6, about: 'How wildly the gnats twitch and dart off their line.' },
    frame: { default: 1, min: 0.4, max: 1.4, about: 'Thickness of the sash bars across the panes.' },
    spill: { default: 1, min: 0.55, max: 1.6, about: 'Reach of the light spilling around the window.' },
  },
  variants: {
    duskSwarm: {
      about: 'A dense cloud darts faster and wider around a cold blue window.',
      colors: ['#7fd4ff', '#343f9c', '#ffd76a', '#f3fbff'],
      params: { count: 24, spread: 0.36, dart: 1.5, laps: 2 },
    },
    quietNight: {
      about: 'A few calm gnats trace a small amber window in a hushed evening.',
      colors: ['#ffc266', '#7a4a2a', '#ffe9ad', '#fff7e0'],
      speed: 0.65,
      params: { count: 6, spread: 0.1, dart: 0.4, windowSize: 0.78, spill: 0.7 },
    },
    sunsetPane: {
      about: 'A broad rose window throws a wide glow while large gnats circle close.',
      colors: ['#ff8a6b', '#8f2e70', '#ffd36b', '#fff1d6'],
      params: { windowSize: 1.24, gnatSize: 0.105, spill: 1.55, frame: 0.55 },
    },
  },
  build(fx) { scene(fx, false); },
  reduced(fx) { scene(fx, true); },
});
