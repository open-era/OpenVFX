import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { stickGlint, stickPile } from '../../shapes/stacked-stick-glints.ts';

type Param = 'sticks' | 'length' | 'thickness' | 'depth' | 'fan' | 'glintSize' | 'cascade' | 'flash' | 'motes';

interface StickSpot {
  pa: [number, number];
  pb: [number, number];
  glint: [number, number];
  peak: number;
}

/**
 * Where each stick sits in the pile: world x (right), y (up), z (away) projected to the 2D view through the same
 * oblique depth shear the pile shader uses. Three layers, bottom to top, each stick higher than the one before.
 */
function stickSpots(n: number, L: number, r: number, depth: number, fan: number, seed: number, start: number, step: number): StickSpot[] {
  const b = n <= 4 ? 2 : 3;
  const t = n >= 8 ? 2 : 1;
  const m = n - b - t;
  const proj = (x: number, y: number, z: number): [number, number] => [x - z * depth * 0.78, y + z * depth * 0.58];
  const out: StickSpot[] = [];
  for (let k = 0; k < n; k += 1) {
    let cx: number;
    let cy: number;
    let cz: number;
    let yaw: number;
    let halfLen: number;
    if (k < b) {
      const j = k;
      cx = (j - (b - 1) * 0.5) * 0.06 * L;
      cy = r;
      cz = ((b - 1) * 0.5 - j) * 2.06 * r;
      yaw = fan * ((-0.62 + 1.24 * j / Math.max(b - 1, 1)) + 0.22 * Math.sin(k * 2.1 + seed * 6.3));
      halfLen = 0.5 * L - r;
    } else if (k < b + m) {
      const j = k - b;
      const xs = m >= 3 ? 0.32 * L : (m === 2 ? 0.26 * L : 0);
      cx = (j - (m - 1) * 0.5) * xs;
      cy = 3 * r;
      cz = ((m - 1) * 0.5 - j) * 0.12 * r;
      yaw = Math.PI / 2 + fan * (0.32 * (j - (m - 1) * 0.5) + 0.20 * Math.sin(k * 1.7 + seed * 4.1));
      halfLen = 0.39 * L - r;
    } else {
      const j = k - b - m;
      cx = ((t - 1) * 0.5 - j) * 0.04 * L;
      cy = 5 * r;
      cz = ((t - 1) * 0.5 - j) * 2.06 * r;
      yaw = fan * ((-0.45 + 0.90 * j / Math.max(t - 1, 1)) + 0.28 * Math.sin(k * 2.7 + seed * 5.3));
      halfLen = 0.45 * L - r;
    }
    halfLen = Math.max(halfLen, 0.08);
    const ax = Math.cos(yaw);
    const az = Math.sin(yaw);
    const pa = proj(cx - ax * halfLen, cy, cz - az * halfLen);
    const pb = proj(cx + ax * halfLen, cy, cz + az * halfLen);
    const sg = 0.24 + 0.52 * (((k + 0.5) * 0.6180339 + seed * 0.731 + 0.17) % 1);
    const glint = proj(cx + ax * ((sg - 0.5) * 2 * halfLen), cy + r * 0.92, cz + az * ((sg - 0.5) * 2 * halfLen));
    out.push({ pa, pb, glint, peak: start + k * step });
  }
  return out;
}

const START = 0.08;

export default defineEffect({
  id: 'light.stacked-stick-glints',
  title: 'Stacked sticks glinting in sequence',
  category: 'light',
  use: 'Place at the foot of a pile of stacked sticks when it should catch the light, one stick at a time, from the bottom layer up to the top.',
  find: {
    en: ['sequential glints across stacked sticks', 'glints jumping stick to stick in a stack', 'sparkles passing over a pile of sticks', 'stacked logs catching light in turn', 'shining highlights on a stick pile'],
    zh: ['堆叠木棍依次闪光', '木棍堆上的顺序反光', '叠放的棍子逐个闪烁', '光点从一根木棍跳到另一根', '木柴堆依次闪耀'],
  },
  events: ['spawn', 'ui.ready'],
  timing: 'once',
  duration: 1.8,
  extent: 1.32,
  extentMax: 1.9,
  center: [0, 0.62],
  kind: 'glints',
  objects: ['sticks'],
  params: {
    sticks: { default: 6, min: 4, max: 8, about: 'Number of sticks stacked in the three layers.' },
    length: { default: 1.9, min: 1.4, max: 2.4, about: 'Length of each stick in units.' },
    thickness: { default: 0.17, min: 0.12, max: 0.24, about: 'Radius of each stick in units.' },
    depth: { default: 0.68, min: 0.4, max: 0.95, about: 'How far the three-quarter depth view leans the pile.' },
    fan: { default: 0.12, min: 0, max: 0.32, about: 'How far the sticks fan out of parallel, in radians.' },
    glintSize: { default: 0.54, min: 0.32, max: 0.78, about: 'Reach of each star glint in units.' },
    cascade: { default: 0.62, min: 0.35, max: 0.72, about: 'Fraction of the play the glint wave takes to climb the whole stack.' },
    flash: { default: 0.11, min: 0.08, max: 0.22, about: 'Fraction of the play each glint lasts.' },
    motes: { default: 12, min: 0, max: 24, about: 'Loose sparkle motes drifting off the pile, 0 for none.' },
  },
  variants: {
    goldenDry: {
      about: 'Warm sunlit timber with a few large slow glints stepping up a low stack.',
      colors: ['#e3a24a', '#7a431d', '#ffd98a', '#fff6da'],
      params: { sticks: 4, glintSize: 0.66, cascade: 0.68, flash: 0.2, motes: 6 },
      speed: 0.85,
    },
    frostedTwigs: {
      about: 'A tall slim pale stack with quick small icy glints and lots of drifting sparkle.',
      colors: ['#8fd7f2', '#345a7a', '#cdf4ff', '#ffffff'],
      params: { sticks: 8, length: 2.3, thickness: 0.13, fan: 0.24, glintSize: 0.34, cascade: 0.4, flash: 0.09, motes: 22 },
      speed: 1.15,
    },
    emberPile: {
      about: 'Thick charred sticks with broad orange glints that flare slowly across the stack.',
      colors: ['#ff8a3d', '#5a2412', '#ffcf7a', '#fff2d2'],
      params: { sticks: 6, thickness: 0.22, depth: 0.82, glintSize: 0.62, cascade: 0.7, flash: 0.21, motes: 18 },
      speed: 0.9,
    },
    stackedParade: {
      about: 'A tidy straight stack of seven sticks with brisk little glints marching up the layers.',
      colors: ['#6ee7b7', '#1f5c4a', '#c9fbe4', '#f4fffb'],
      params: { sticks: 7, fan: 0, depth: 0.9, glintSize: 0.4, cascade: 0.46, flash: 0.1, motes: 8 },
      speed: 1.2,
    },
  },
  build(fx) {
    const { sticks, length, thickness, depth, fan, glintSize, cascade, flash, motes } = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.min(8, Math.max(4, Math.round(sticks)));
    const L = length * k;
    const r = thickness * k;
    const seed = fx.rand.next();
    const dur = fx.duration;
    const step = cascade / (n - 1);
    const spots = stickSpots(n, L, r, depth, fan, seed, START, step);

    // The stack bounds the cushion so the pile fills its quad tightly, in every parameter mix.
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const s of spots) {
      for (const [x, y] of [s.pa, s.pb]) {
        minX = Math.min(minX, x - r);
        maxX = Math.max(maxX, x + r);
        minY = Math.min(minY, y - r);
        maxY = Math.max(maxY, y + r);
      }
    }
    const pad = 0.05;
    const scx = (minX + maxX) / 2;
    const scy = (minY + maxY) / 2;
    const shw = (maxX - minX) / 2 + pad;
    const shh = (maxY - minY) / 2 + pad;

    fx.shape(disc, {
      name: 'shadow', space: 'ground', dur, pos: [0, 0.08],
      size: [0.44 * L, 0.24 * L],
      color: 'dark', color2: 'dark', glow: 0,
      alpha: (u: number) => 0.34 * (1 - ease.inOut(clamp01((u - 0.82) / 0.18))),
      p: { radius: 0.92, hole: -0.1, bloom: 0 },
    });

    fx.shape(stickPile, {
      name: 'sticks', dur, pos: [scx, scy], size: [shw, shh],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      alpha: keys([0, 1], [0.82, 1], [1, 0]),
      p: { count: n, len: L, rad: r, depth, fan, start: START, step, flash, seed, offx: scx, offy: scy },
    });

    const flashDur = flash * dur;
    for (let i = 0; i < spots.length; i += 1) {
      const spot = spots[i]!;
      const at = Math.max(0, spot.peak * dur - 0.35 * flashDur);
      const gs = glintSize * k * (0.86 + 0.28 * fx.rand.next());
      const turn = (fx.rand.next() - 0.5) * 0.7;
      fx.shape(stickGlint, {
        name: 'glints', at, dur: flashDur, pos: spot.glint,
        size: (u: number) => gs * (0.5 + 0.5 * ease.outCubic(clamp01(u / 0.32))),
        rot: turn,
        color: 'accent', color2: 'core', color3: 'primary', glow: 0.7,
        alpha: keys([0, 0], [0.35, 1], [0.55, 0.8], [1, 0]),
        p: { turn: 0, reach: 0.94, streak: 0.95, bloom: 1, core: 0.24 },
      });
      fx.sound('tick', { at: spot.peak * dur, pitch: 0.9 + 0.07 * i, volume: 0.08 });
    }

    fx.light({
      name: 'glints', color: 'accent', dur, pos: [0, 3.2 * r],
      radius: 2.6 * k,
      intensity: (u: number) => {
        const p = clamp01((u - START) / Math.max(step * (n - 1) + flash * 0.5, 0.02));
        return 1.15 * Math.sin(Math.PI * p) * (0.55 + 0.45 * Math.sin(Math.PI * p));
      },
    });

    // Loose motes lift off the pile in 3D: a box over the stack that follows the game's gravity and wind.
    fx.field({
      name: 'motes', sprite: 'mote', count: motes * fx.intensity,
      emit: Math.max(0.05, cascade * dur * 0.9),
      life: [0.32, 0.55],
      from3d: { shape: 'box', at: [0, 3.0 * r, 0], w: 0.8 * L, h: 6.0 * r, d: Math.max(0.25, 0.3 * L) },
      speed: [0.12 * k, 0.6 * k], dir: Math.PI / 2, spread: 0.95,
      gravity: -0.55 * k, drag: 0.7,
      size: [0.04 * k, 0.09 * k],
      sizeOver: keys([0, 0], [0.22, 1], [0.75, 0.8], [1, 0]),
      alphaOver: keys([0, 0], [0.18, 0.9], [0.6, 0.65], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: 0.8,
    });

    fx.sound('sparkle', { at: (START + 0.06 * cascade) * dur, pitch: 1.32, volume: 0.17 });
  },
});
