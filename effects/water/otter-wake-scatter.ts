import { defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { crayfishFlee, otterSwimmer } from '../../shapes/otter-wake-scatter.ts';

type Params =
  | 'reach'
  | 'ripples'
  | 'crest'
  | 'wakeWidth'
  | 'wakeSpread'
  | 'otterSize'
  | 'glide'
  | 'crayfish'
  | 'scatter'
  | 'craySize'
  | 'flurry'
  | 'claws'
  | 'drops';

const DURATION = 2;
const SWIM_TIME = 1.42;

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

const lerpAngle = (a: number, b: number, t: number): number => {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + d * t;
};

function buildScene(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const phase = TAU * fx.rand.next();
  const reach = p.reach * k * (calm ? 0.82 : 1);
  const glide = p.glide * (calm ? 0.62 : 1);
  const otterSize = p.otterSize * k * (calm ? 0.94 : 1);
  const scatter = p.scatter * k * (calm ? 0.55 : 1);
  const craySize = p.craySize * k;
  const flurry = p.flurry * (calm ? 0.72 : 1);
  const wakeWidth = p.wakeWidth * k;
  const crest = p.crest * k;
  const nRings = Math.max(2, Math.round(p.ripples));
  const nCray = Math.max(1, Math.round(p.crayfish));

  // ---- The otter's glide across the water: one analytic path shared by the animal and its wake.
  const x0 = -glide / 2;
  const x1 = glide / 2;
  const pathY = (xn: number): number => k * (0.28 + 0.05 * xn + 0.12 * Math.sin(phase + xn * 2.2));
  const otterAt = (t: number): Vec2 => {
    const u = clamp01((t - 0.02) / SWIM_TIME);
    const e = ease.inOut(u);
    return [k * (x0 + (x1 - x0) * e), pathY(e)];
  };
  const otterSlope = (t: number): number => {
    const a = otterAt(t - 0.035);
    const b = otterAt(t + 0.035);
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  };

  // ---- 1. Expanding wake rings staggered outward from the otter's path.
  for (let i = 0; i < nRings; i += 1) {
    const maxR = reach * (1 - 0.13 * i);
    const thick = crest * (1 - 0.1 * i);
    const quadR = maxR / 0.8;
    const rel = thick / quadR;
    fx.shape(ring, {
      name: 'ripples',
      at: 0.09 + i * 0.13,
      dur: 1.35,
      pos: [(i % 2 === 0 ? -0.1 : 0.12) * i * k, (0.30 + 0.03 * i) * k],
      size: [quadR, quadR * 0.62],
      color: 'secondary',
      color2: 'primary',
      color3: 'core',
      glow: 0.45,
      p: {
        radius: ramp(0.1, 0.8, ease.outCubic),
        width: keys([0, 0.02], [0.1, rel], [0.74, rel * 0.55], [0.985, 0]),
        bloom: keys([0, 1], [0.66, 1], [0.985, 0]),
      },
    });
  }

  // ---- 2. The V of foam trailing behind the otter as it pushes forward.
  const wakeAt = 0.05;
  const wakeDur = 1.8;
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'wake',
      at: wakeAt,
      dur: wakeDur,
      segments: 26,
      path: (s, u) => {
        const t = wakeAt + u * wakeDur;
        const ox = otterAt(Math.min(t, 0.02 + SWIM_TIME))[0];
        const apexX = ox - 0.52 * otterSize;
        const startX = k * x0 - 0.22 * k;
        const x = startX + (apexX - startX) * s;
        const xn = clamp01((x / k - x0) / Math.max(0.001, x1 - x0));
        const cy = pathY(xn);
        const d = Math.max(0, apexX - x);
        const du = d / k;
        const wave = 0.03 * k * Math.sin(du * 4.2 - phase * 2 + side * 0.7) * Math.min(1, du * 1.1);
        const off = 0.08 * k + 0.17 * p.wakeSpread * d;
        return [x, cy + side * (off + wave)];
      },
      width: u => wakeWidth * keys([0, 0], [0.07, 1], [0.78, 0.8], [0.985, 0])(u),
      taper: q => Math.pow(q, 0.8),
      color: ['secondary', 'primary', 'core'],
      glow: 0.2,
    });
  }

  // ---- 3. The otter itself, gliding across the surface and diving away.
  const swimScale = keys([0, 0.55], [0.06, 1], [0.85, 1], [0.975, 0]);
  fx.shape(otterSwimmer, {
    name: 'otter',
    at: 0.02,
    dur: SWIM_TIME,
    pos: u => otterAt(0.02 + u * SWIM_TIME),
    rot: u => otterSlope(0.02 + u * SWIM_TIME),
    size: u => otterSize * swimScale(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.12,
    p: {
      sway: u => (calm ? 0.35 : 1) * Math.sin(phase + u * TAU * 2.4) * (0.55 + 0.45 * Math.sin(u * Math.PI)),
    },
  });

  // ---- 4. The crayfish cluster: each senses the wake and darts outward along its own curving dash.
  const clusterY = 0.12 * k;
  for (let i = 0; i < nCray; i += 1) {
    const ang = phase + TAU * (i / nCray) + fx.rand.range(-0.34, 0.34);
    const startR = (0.26 + 0.42 * fx.rand.next()) * k;
    const sx = Math.cos(ang) * startR * 1.08;
    const sy = clusterY + Math.sin(ang) * startR * 0.7;
    const swirl = (i % 2 === 0 ? 1 : -1) * (0.18 + 0.16 * fx.rand.next()) * (calm ? 0.6 : 1);
    const dist = scatter * (0.62 + 0.55 * fx.rand.next());
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const startRot = ang + fx.rand.range(-0.7, 0.7);
    const launch = (0.08 + i * 0.07 + fx.rand.next() * 0.05) / flurry;
    const dur = (0.78 / flurry) * (0.9 + 0.18 * fx.rand.next());
    const claws = p.claws * (0.65 + 0.35 * fx.rand.next());
    const tone = 0.9 + 0.2 * fx.rand.next();
    const posAt = (u: number): Vec2 => {
      const q = ease.outCubic(clamp01(u));
      const bend = 0.2 * swirl * Math.sin(Math.PI * q);
      return [
        sx + dist * (ca * q - sa * bend),
        sy + dist * (sa * q * 0.92 + ca * bend),
      ];
    };
    const headingAt = (u: number): number => {
      const a = posAt(Math.max(0, u - 0.02));
      const b = posAt(Math.min(1, u + 0.02));
      return Math.atan2(b[1] - a[1], b[0] - a[0]);
    };
    const grow = keys([0, 0], [0.05, 1], [0.8, 1], [0.97, 0]);
    fx.shape(crayfishFlee, {
      name: 'crayfish',
      at: launch,
      dur,
      pos: posAt,
      rot: u => lerpAngle(startRot, headingAt(u), ease.out(clamp01(u / 0.24))),
      size: u => craySize * tone * grow(u),
      color: 'accent',
      color2: 'primary',
      color3: 'core',
      glow: 0.18,
      p: {
        claws: u => claws * (0.62 + 0.38 * Math.sin(Math.PI * u)),
        flick: u => (calm ? 0.4 : 1) * 0.85 * Math.sin(u * TAU * 1.8 + i * 1.3 + phase) * (1 - 0.35 * u),
        dash: u => keys([0, 0.4], [0.22, 1], [0.74, 0.85], [0.96, 0])(u),
      },
    });
  }

  // ---- 5. Cool spray droplets flung from the rolled-up wake.
  fx.sprites({
    name: 'spray',
    sprite: 'spark',
    count: Math.round(p.drops * fx.intensity),
    at: 0.05,
    emit: 0.24,
    life: [0.34, 0.68],
    from: { shape: 'disc', r: 1.2 * k, at: [0, 0.18 * k] },
    speed: [1.8 * k, 4.8 * k],
    drag: 1.7,
    gravity: 8.5 * k,
    size: [0.045 * k, 0.09 * k],
    aspect: [1.2, 2.3],
    rot: 'velocity',
    sizeOver: fall(0.45),
    color: ['core', 'primary', 'accent'],
    glow: 0.35,
  });

  // ---- 6. Light bubbles and silt motes rising from the stirred mud.
  fx.sprites({
    name: 'bubbles',
    sprite: 'mote',
    count: Math.max(2, Math.round(p.drops * 0.45 * fx.intensity)),
    at: 0.08,
    emit: 0.36,
    life: [0.45, 0.9],
    from: { shape: 'disc', r: 1.2 * k, at: [0, 0.1 * k] },
    speed: [0.35 * k, 1.5 * k],
    drag: 1,
    gravity: -0.7 * k,
    size: [0.04 * k, 0.08 * k],
    sizeOver: keys([0, 0.5], [0.24, 1], [0.84, 0.8], [1, 0]),
    color: ['primary', 'accent', 'core'],
    glow: 0.55,
  });

  fx.feel({ at: 0.12, shake: 0.06 });
  fx.sound('splash', { at: 0.05, volume: 0.75, pitch: 0.95 });
  fx.sound('bubble', { at: 0.18, volume: 0.4 });
}

export default defineEffect({
  id: 'water.otter-wake-scatter',
  title: 'Otter wake crayfish scatter',
  category: 'water',
  use: 'Play on a pond or river surface when a swimming otter sends its rippling wake through a cluster of crayfish and they dart away.',
  find: {
    en: ['otter wake crayfish scatter', 'crayfish flee ripples', 'startled crayfish', 'pond otter wake', 'river otter stirs water'],
    zh: ['水獭尾流惊跑小龙虾', '小龙虾四散逃开', '水獭游过涟漪', '溪流小动物惊逃'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 3.5,
  extentMax: 4.3,
  kind: 'flock',
  objects: ['otter', 'crayfish'],
  elemental: true,
  params: {
    reach: { default: 2.5, min: 1.9, max: 3.1, about: 'How far the outer wake ring spreads in world units.' },
    ripples: { default: 3, min: 2, max: 4, about: 'Number of concentric wake rings pushed out behind the otter.' },
    crest: { default: 0.17, min: 0.1, max: 0.26, about: 'Thickness of the bright crest on each wake ring.' },
    wakeWidth: { default: 0.25, min: 0.16, max: 0.34, about: 'Thickness of the two foamy arms of the V wake.' },
    wakeSpread: { default: 0.9, min: 0.45, max: 1.3, about: 'How wide the V of foam fans out behind the otter.' },
    otterSize: { default: 0.85, min: 0.68, max: 1, about: 'Half-size of the swimming otter.' },
    glide: { default: 3.1, min: 2.4, max: 3.9, about: 'Distance the otter swims across the water.' },
    crayfish: { default: 5, min: 3, max: 6, about: 'Number of crayfish that scatter from the wake.' },
    scatter: { default: 1.75, min: 1.35, max: 2.35, about: 'How far each crayfish darts away from the cluster.' },
    craySize: { default: 0.58, min: 0.45, max: 0.75, about: 'Half-size of a fleeing crayfish.' },
    flurry: { default: 1, min: 0.7, max: 1.35, about: 'How fast and abruptly the crayfish startle and dart.' },
    claws: { default: 0.55, min: 0.15, max: 1, about: 'How wide the pincers of each crayfish stand open.' },
    drops: { default: 14, min: 6, max: 30, about: 'Number of spray droplets flung up from the wake, with matching bubbles.' },
  },
  variants: {
    redAmbush: {
      about: 'A crowded orange-red pond burst with wide-open claws as every crayfish darts at once.',
      colors: ['#ff6a3d', '#a92a1e', '#ffe07a', '#fff6e6'],
      params: { crayfish: 6, claws: 1, scatter: 2.2, flurry: 1.25, drops: 26 },
    },
    stillPool: {
      about: 'A quiet shallow pool with fewer, wider rings and short gentle scuttles.',
      speed: 0.72,
      parts: { spray: { density: 0.5 }, bubbles: { density: 0.4 } },
      params: { ripples: 2, reach: 2, scatter: 1.4, flurry: 0.72, wakeWidth: 0.18, crest: 0.18 },
    },
    midnightWake: {
      about: 'A moonlit blue wake where a broad foamy bow rolls through as the crayfish scatter.',
      colors: ['#6be6ff', '#124a9e', '#c9fbff', '#ffffff'],
      params: { wakeWidth: 0.3, wakeSpread: 1.3, ripples: 4, reach: 2.9, otterSize: 0.92 },
    },
    mudPanic: {
      about: 'A murky green-brown stampede of big crayfish flinging extra silt and droplets.',
      colors: ['#9fc24a', '#3f5a1c', '#e4f48a', '#f0ffe0'],
      parts: { otter: { colors: '#5a3a1e' } },
      params: { craySize: 0.75, scatter: 2.3, flurry: 1.33, drops: 28, claws: 0.85, wakeWidth: 0.31 },
    },
  },
  build(fx) {
    buildScene(fx, false);
  },
  reduced(fx) {
    buildScene(fx, true);
  },
});
