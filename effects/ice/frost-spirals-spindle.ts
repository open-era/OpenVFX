import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { frostBase, spiralGlints, spindlePost } from '../../shapes/frost-spirals-spindle.ts';

type Param = 'radius' | 'turns' | 'width' | 'spin' | 'columnHeight' | 'glints' | 'motes' | 'crystals';
const duration = 2.4;
const y0 = 0.34;

function build(fx: Fx<Param>) {
  const { radius, turns, width, spin, columnHeight, glints, motes, crystals } = fx.p as Record<Param, number>;
  const calm = fx.reduced === true;
  const k = Math.sqrt(fx.intensity);
  const R = radius;
  const H = columnHeight;
  const y1 = H - 0.08;
  const span = y1 - y0;
  const cy = (y0 + y1) / 2;
  const phase = fx.rand.next() * TAU;
  const salt = fx.rand.next();
  const spinRate = spin * (calm ? 0.22 : 1);

  // The frost winds up from the foot of the spindle, holds, then unwinds from the foot upward.
  const head = (u: number) => ease.outCubic(clamp01(u / 0.46));
  const tail = (u: number) => ease.inOut(clamp01((u - 0.60) / 0.38));
  const weight = keys([0, 0.55], [0.10, 1], [0.64, 1], [0.90, 0.32], [0.985, 0]);

  // 1. Rime creeping over the ground around the foot of the spindle.
  const baseR = (R * 0.88 + 0.12) / 0.76;
  const baseGrow = (u: number) => u < 0.24 ? ease.outCubic(clamp01(u / 0.24)) : 1 - ease.inOut(clamp01((u - 0.66) / 0.30));
  fx.shape(frostBase, {
    name: 'baseFrost', space: 'ground', at: 0.03, dur: duration,
    size: u => baseR * baseGrow(u), color: 'secondary', color2: 'primary', color3: 'core',
    glow: 0.18, p: { salt },
  });

  // 2. A low turned pedestal on the ground, and ice spikes sprouting around it.
  fx.mesh({
    name: 'spindle', geometry: 'column', dur: duration, size: H * 0.26, pos: [0, 0, 0], count: 1,
    variation: 0, color: 'secondary', color2: 'primary', color3: 'core', rim: 0.6, emissive: 0.1,
    erode: keys([0, 0], [0.68, 0], [0.94, 1], [1, 1]), fallback: 'none',
  });
  fx.mesh({
    name: 'frostCrystals', geometry: 'spikes', at: 0.06, dur: duration,
    count: Math.round(crystals * fx.intensity), radius: R * 0.78 + 0.06, variation: 0.45,
    rot: u => phase + u * 0.55,
    size: u => (0.34 + 0.16 * R) * keys([0, 0], [0.16, 1], [0.68, 1], [0.96, 0])(u),
    pos: [0, 0, 0.01], color: 'primary', color2: 'secondary', color3: 'core', rim: 0.8, emissive: 0.18,
    fallback: 'none',
  });

  // 3. The slender turned spindle post itself, frosting away at the end.
  const postW = 0.11 * H + 0.06;
  fx.shape(spindlePost, {
    name: 'spindle', dur: duration, pos: [0, H * 0.5], size: [postW, H * 0.5 + 0.14],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.12,
    alpha: keys([0, 1], [0.70, 1], [0.92, 0], [1, 0]),
  });

  // 4. Two frost ribbons spiralling up around the post in space.
  const thick = width * k;
  const taper = (s: number) => Math.pow(Math.max(0, Math.sin(Math.PI * clamp01(s))), 0.5);
  const band = { dur: duration, head, tail, segments: 96, taper };
  const point = (arm: number, s: number, u: number, offset: number): [number, number] => {
    const a = phase + arm * Math.PI + s * turns * TAU + spinRate * (u - 0.5);
    const r = R + offset;
    return [r * Math.cos(a), y0 + s * span];
  };
  for (let arm = 0; arm < 2; arm++) {
    fx.ribbon({
      ...band, name: 'spirals', path: (s, u) => point(arm, s, u, 0),
      width: u => thick * weight(u), color: ['secondary', 'primary', 'accent', 'primary', 'secondary'], glow: 0.22,
    });
    fx.ribbon({
      ...band, name: 'spirals', path: (s, u) => point(arm, s, u, thick * weight(u) * taper(s) * 0.26),
      width: u => thick * 0.42 * weight(u), color: ['primary', 'accent', 'core', 'accent', 'primary'], glow: 0.5,
    });
  }

  // 5. Twinkling glints riding the two spirals.
  fx.shape(spiralGlints, {
    name: 'glints', dur: duration, pos: [0, cy], size: [R + 0.75, span * 0.5 + 0.6],
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.7,
    alpha: keys([0, 1], [0.93, 1], [0.985, 0], [1, 0]),
    p: { phase, turns, spin: spinRate, radius: R, y0, span, cy, count: Math.round(glints), star: 0.22 * k },
  });

  // 6. Sparkling frost dust shed in three dimensions all around the spindle.
  fx.field({
    name: 'motes', sprite: 'mote', count: Math.round(motes * fx.intensity), emit: 0.75,
    life: [0.55, 1.05],
    from3d: { shape: 'box', w: R * 1.6 + 0.1, h: span * 0.9, d: R * 1.6 + 0.1, at: [0, cy, 0] },
    speed: [0.04, 0.32], drag: 2.0, gravity: 0.28, gravityZ: -0.06,
    flow: { strength: 0.22, z: 0.18, scale: 0.5, scroll: 0.9 },
    size: [0.035 * k, 0.085 * k], sizeOver: keys([0, 0], [0.14, 1], [0.55, 0.78], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.5, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'], glow: 0.9,
  });

  fx.sound('shimmer', { at: 0.04, volume: 0.3, pitch: 1.08 });
  fx.sound('sparkle', { at: 0.42, volume: 0.4, pitch: 1.2 });
}

export default defineEffect({
  id: 'ice.frost-spirals-spindle',
  title: 'Frost spirals around spindle',
  category: 'ice',
  use: 'Play centered on a spindle, post or upright prop while a frost charm winds ribbons of ice and glittering glints around it.',
  find: {
    en: ['sparkling frost spirals around spindle', 'frost winding around a post', 'ice spiral enchantment', 'glittering frost coil on a spindle', 'rime spirals wrapping a pole'],
    zh: ['冰霜螺旋缠绕纺锤', '寒气旋绕立柱', '闪烁冰霜缠绕', '冰霜魔咒螺旋', '霜花绕柱'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration,
  extent: 1.8,
  extentMax: 2.25,
  center: [0, 0.85],
  elemental: true,
  kind: 'vortex',
  objects: ['spindle'],
  params: {
    radius: { default: 0.78, min: 0.62, max: 1.02, about: 'Radius of the frost spirals around the spindle in units.' },
    columnHeight: { default: 2.35, min: 1.75, max: 2.85, about: 'Height of the spindle post and the reach of the winding frost in units.' },
    turns: { default: 1.9, min: 1.2, max: 2.4, about: 'Turns of each frost spiral between the foot and the top of the spindle.' },
    width: { default: 0.24, min: 0.14, max: 0.34, about: 'Full width of each frost ribbon in units.' },
    spin: { default: 2.8, min: 0.6, max: 5.5, about: 'How far the spirals turn in radians while held.' },
    glints: { default: 6, min: 2, max: 8, about: 'Star glints twinkling along the spirals.' },
    motes: { default: 480, min: 200, max: 760, about: 'Frost motes shed into the air around the spindle.' },
    crystals: { default: 9, min: 5, max: 14, about: 'Ice spikes sprouting around the foot of the spindle.' },
  },
  variants: {
    hoarfrost: {
      about: 'A fast, dense flurry of glitter wraps a slim spindle for a quick frost charm.',
      speed: 1.35,
      params: { radius: 0.74, turns: 2.15, width: 0.17, glints: 8, motes: 680, crystals: 6 },
    },
    deepFreeze: {
      about: 'A broad, deep blue winding of heavy frost and tall ice spikes for a strong freeze.',
      colors: ['#6fd8ff', '#2a55d6', '#f0fbff'],
      params: { radius: 1.0, turns: 1.2, width: 0.33, spin: 1.6, crystals: 14, glints: 5 },
    },
    miniCharm: {
      about: 'A small, quiet enchantment that barely lifts off the ground for a tiny prop.',
      scale: 0.6,
      speed: 0.85,
      params: { columnHeight: 1.78, crystals: 6, motes: 210, glints: 4 },
    },
  },
  build,
  reduced: build,
});
