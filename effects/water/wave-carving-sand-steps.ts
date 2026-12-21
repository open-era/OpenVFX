import { defineEffect, ease, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { sandSteps, waveWash } from '../../shapes/wet-sand-steps.ts';

const duration = 2.8;
const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

type Fx = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
type PName = 'radius' | 'steps' | 'relief' | 'reach' | 'sheet' | 'foam' | 'gloss' | 'grain' | 'spray' | 'mist' | 'clods';

function carve(fx: Fx, calm: boolean) {
  const { radius, steps, relief, reach, sheet, foam, gloss, grain, spray, mist, clods } = fx.p as Record<PName, number>;
  const k = Math.sqrt(fx.intensity);
  const span = radius * k;
  const ww = 1.75 / steps;
  const cShift = -0.92;
  const cutTop = cShift + 1.90 * reach;
  const n = (cutTop - cShift) / ww;
  const phase = fx.rand.range(0, 1);
  const roll = fx.rand.angle();

  // The wash climbs from below the bank to the top, holds, then drains back step by step.
  const cut = (u: number) => {
    const p = Math.min(1, Math.max(0, (u - 0.045) / 0.395));
    return -1.60 + (cutTop + 1.60) * ease.outCubic(p);
  };
  const front = (u: number) => {
    if (u <= 0.46) return cut(u);
    const q = Math.min(1, Math.max(0, (u - 0.46) / (calm ? 0.36 : 0.34)));
    const a = -n + (n + 1.6) * smooth(q);
    const z = -(Math.floor(a) + smooth(a - Math.floor(a)));
    return cShift + ww * z;
  };
  // Thickness of the wash sheet: a broad surge that thins to a film as it drains back.
  const swell = (u: number) => (0.46 - 0.20 * smooth((u - 0.44) / 0.08)) * (0.78 + 0.50 * sheet);
  const size = (u: number) => span * smooth(u / 0.05) * (1 - smooth((u - 0.865) / 0.085));
  const base = { space: 'ground' as const, dur: duration, size, glow: 0 };
  const surf = { cut, front, steps, relief, grain, phase };

  // The wet sand bank with its carved terrace steps, then the wet sheen on the drained treads.
  fx.shape(sandSteps, {
    ...base, name: 'steps', color: 'primary', color2: 'secondary', color3: 'accent',
    p: { ...surf, pass: 0 },
  });
  fx.shape(sandSteps, {
    ...base, name: 'steps', color: 'accent', color2: 'core', color3: 'primary',
    p: { ...surf, pass: 1, gloss },
  });

  // The sheet of water washing up the bank and draining away between the steps.
  fx.shape(waveWash, {
    ...base, name: 'wave', color: 'accent', color2: 'core', color3: 'core',
    p: { front, swell, sheet, foam, phase },
  });

  // Foam crest riding the water's leading edge, and trailing lace left on the back of the sheet.
  const alive = (u: number) => smooth((front(u) + 1.04) / 0.16);
  const clampU = (v: number) => Math.max(-0.82, Math.min(0.72, v));
  const arcSpan = (u: number, off: number) => Math.min(0.70, Math.sqrt(Math.max(0, (0.72 - front(u) - off) / 0.21)));
  fx.ribbon({
    name: 'foam', space: 'ground', dur: duration, alpha: alive,
    path: (s, u) => {
      const xm = arcSpan(u, 0.04);
      const qx = (2 * s - 1) * xm;
      return [span * qx, span * clampU(front(u) + 0.04 + 0.21 * qx * qx)];
    },
    width: (u) => span * (0.09 + 0.15 * foam) * (0.55 + 0.45 * sheet) * alive(u) * smooth(arcSpan(u, 0.04) / 0.35),
    taper: (s) => 0.55 + 0.45 * Math.sin(Math.PI * s),
    color: 'core', glow: 0.12,
  });
  fx.ribbon({
    name: 'foam', space: 'ground', dur: duration, alpha: alive,
    path: (s, u) => {
      const lag = -swell(u) * 0.62 + 0.03 * Math.sin((2 * s - 1) * 5.0 + phase * 6.0 + u * 14.0);
      const xm = Math.min(0.68, Math.sqrt(Math.max(0, (0.72 - front(u) - lag) / 0.21)));
      const qx = (2 * s - 1) * xm;
      return [span * qx, span * clampU(front(u) + lag + 0.21 * qx * qx)];
    },
    width: (u) => {
      const lag = -swell(u) * 0.62;
      const xm = Math.min(0.68, Math.sqrt(Math.max(0, (0.72 - front(u) - lag) / 0.21)));
      return span * (0.035 + 0.06 * foam) * alive(u) * smooth(xm / 0.35) * (0.6 + 0.4 * Math.sin(u * 9.0 + 0.7));
    },
    color: ['accent', 'core', 'accent'], glow: 0.1,
  });

  // Loose foam flecks swirling on the wash and left fizzing on the wet sand.
  fx.sprites({
    name: 'foam', space: 'ground', flat: true, sprite: 'mote', at: 0.05,
    count: Math.max(1, Math.round((12 + 14 * foam) * fx.intensity)), emit: 1.35, life: [0.45, 0.88],
    from: { shape: 'box', at: [0, 0], w: span * 1.5, h: span * 1.4 },
    dir: Math.PI / 2, spread: 2.6, speed: [0.04, 0.28], drag: 1.4,
    size: [0.045 * k, 0.095 * k], sizeOver: keys([0, 0.35], [0.2, 1], [1, 0]),
    alphaOver: keys([0, 0], [0.15, 1], [0.65, 0.8], [1, 0]),
    color: ['core', 'core', 'accent'], glow: 0.12,
  });

  // Real 3D spray: wet droplets flung up off the sand and falling back onto the wash (from3d).
  fx.field({
    name: 'spray', sprite: 'mote', at: 0.06,
    count: Math.max(1, Math.round(spray * 4 * fx.intensity)), emit: 0.72,
    life: calm ? [0.3, 0.46] : [0.32, 0.58],
    from3d: { shape: 'box', at: [0, 0.08 * k, 0], w: span * 1.1, h: 0.05, d: span * 0.9 },
    dir: Math.PI / 2, spread: calm ? 1.2 : 1.4, speed: calm ? [0.8, 1.9] : [1.6, 3.6],
    gravity: calm ? 4.5 : 5.5, drag: 0.7,
    size: [0.04 * k, 0.085 * k], aspect: [1, 1.7], rot: 'velocity',
    sizeOver: keys([0, 0.55], [0.25, 1], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.6, 0.85], [1, 0]),
    color: ['core', 'core', 'accent'], glow: 0.25,
  });

  // Wet sand clods knocked loose by the carving front, tumbling up and falling back (3D mesh).
  fx.mesh({
    name: 'clods', geometry: 'chunks', at: 0.12, dur: calm ? 0.9 : 0.76,
    count: Math.max(1, Math.round(clods * fx.intensity)),
    pos: [0, 0.04, 0.15], radius: 0.55,
    speed: calm ? 0.3 : 0.9, lift: calm ? 1.1 : 2.2, gravity: calm ? 4.5 : 6.4, spin: calm ? 4 : 8,
    variation: 0.55, rot: roll,
    size: (u) => 0.12 * k * smooth(u / 0.05) * (1 - smooth((u - 0.78) / 0.22)),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.3, emissive: 0.08,
    fallback: {
      shape: disc,
      spec: {
        dur: 0.76, pos: [0, 0.32], size: (u) => 0.5 * k * smooth(u / 0.05) * (1 - smooth(u)),
        color: 'primary', color2: 'secondary', p: { hole: -0.1, radius: 0.72, bloom: 0.4 },
      },
    },
  });

  // Low sea mist rolling over the wash: planar puffs in 2D, a low 3D cloud above the sand in three.js.
  fx.sprites({
    name: 'mist', at: 0.05, count: Math.max(1, Math.round(mist * fx.intensity)), emit: 1.05,
    life: [0.9, 1.45], sprite: 'puff',
    from: { shape: 'box', at: [0, 0.32 * span], w: span * 1.05, h: span * 0.44 },
    flight: { from3d: { shape: 'sphere', at: [0, 0.30, -0.15], r: 0.15 * span }, flowZ: 0.05 },
    dir: Math.PI / 2, spread: 1.1, speed: calm ? [0.04, 0.2] : [0.08, 0.38], drag: 1.1,
    size: [0.24 * k, 0.44 * k], aspect: [1.3, 1.8], rot: [-0.25, 0.25], spin: [-0.25, 0.25],
    sizeOver: keys([0, 0], [0.2, 1], [0.65, 0.95], [1, 0]),
    alphaOver: keys([0, 0], [0.2, 0.72], [0.65, 0.62], [1, 0]),
    color: ['core', 'core', 'accent'], glow: 0.05,
  });

  fx.sound('water', { at: 0.06, volume: 0.7, pitch: calm ? 0.85 : 0.95 });
  fx.sound('splash', { at: 0.46, volume: 0.55, pitch: calm ? 0.8 : 1.05 });
  if (!calm) fx.feel({ at: 0.12, shake: 0.05 });
}

export default defineEffect({
  id: 'water.wave-carving-sand-steps',
  title: 'Wave carving sand steps',
  category: 'water',
  use: 'Place on wet beach sand at the waterline where a shallow surf surge washes up, cuts terrace steps and drains back.',
  find: {
    en: ['waves carving wet sand steps', 'wave-carved sand terraces', 'surf cutting steps in wet sand', 'tide washing steps into sand', 'receding wash on wet beach'],
    zh: ['海浪在湿沙上刻出台阶', '浪蚀沙阶', '退潮冲刷湿沙阶梯', '海浪冲刷沙滩台阶'],
  },
  events: ['water.splash'],
  elemental: true,
  timing: 'once',
  duration,
  extent: 2.75,
  extentMax: 3.55,
  kind: 'deform',
  objects: ['steps'],
  params: {
    radius: { default: 2.7, min: 2.2, max: 3.4, about: 'Half span of the wet sand bank.' },
    steps: { default: 5, min: 3, max: 7, about: 'Number of terrace steps cut into the sand.' },
    relief: { default: 0.72, min: 0.35, max: 1, about: 'Depth and contrast of the carved risers.' },
    reach: { default: 0.92, min: 0.45, max: 1, about: 'How far up the bank the wash carries and carves.' },
    sheet: { default: 0.55, min: 0.25, max: 0.85, about: 'Froth and thickness of the water sheet.' },
    foam: { default: 0.55, min: 0.25, max: 0.85, about: 'Width of the foam crest and trailing lace.' },
    gloss: { default: 1, min: 0.4, max: 1.6, about: 'Breadth of the wet sheen and glints on the steps.' },
    grain: { default: 42, min: 24, max: 72, about: 'Sand grains across the bank, from coarse to fine.' },
    spray: { default: 38, min: 12, max: 64, about: 'Wet droplets flung up by the wash.' },
    mist: { default: 10, min: 5, max: 18, about: 'Low sea-mist puffs rolling over the wash.' },
    clods: { default: 7, min: 3, max: 12, about: 'Wet sand clods knocked loose by the carving.' },
  },
  variants: {
    monsoon: {
      about: 'A storm surge floods the whole bank with thick froth, heavy spray and low grey rain mist.',
      colors: ['#8f9c7a', '#3c4a52', '#3f9bb8', '#eefaff'],
      params: { reach: 1, sheet: 0.85, foam: 0.85, spray: 60, mist: 18, relief: 0.95, steps: 6, gloss: 0.7 },
      speed: 0.88,
    },
    calmTide: {
      about: 'A small slow lap carries a little way up the sand and leaves three soft, glossy steps.',
      params: { reach: 0.52, steps: 3, sheet: 0.3, foam: 0.3, spray: 12, mist: 5, relief: 0.5, gloss: 1.3 },
      speed: 0.78,
    },
    sunDry: {
      about: 'Warm sunlit sand with sharp dry-carved steps, bright glints and no mist or clods.',
      colors: ['#e8b878', '#a05c3c', '#59c4d8', '#fff3d6'],
      params: { reach: 0.95, steps: 7, relief: 0.95, gloss: 1.6, foam: 0.28, spray: 16, mist: 5 },
      parts: { mist: { off: true }, clods: { off: true } },
    },
    deepCarve: {
      about: 'A broad, slow, deep-cut flight of seven terraces with strong sheen and a wide wash.',
      params: { radius: 3.25, steps: 7, relief: 1, reach: 1, gloss: 1.45, sheet: 0.75, foam: 0.7, spray: 22, mist: 10, clods: 10 },
      scale: 1.05, speed: 0.92,
    },
  },
  build(fx) { carve(fx, false); },
  reduced(fx) { carve(fx, true); },
});
