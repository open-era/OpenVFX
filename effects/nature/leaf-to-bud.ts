import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { leafBud, sealRing } from '../../shapes/leaf-to-bud.ts';

type Params = 'length' | 'breadth' | 'curl' | 'bow' | 'budSize' | 'veins' | 'flecks' | 'sparkles' | 'sway';

const smooth = (x: number) => ease.smooth(clamp01(x));
const arch = (s: number) => Math.sin(Math.PI * s);

function make(fx: Fx<Params>, calm: boolean): void {
  const { length, breadth, curl, bow, budSize, veins, flecks, sparkles, sway } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const dur = fx.duration;
  const soft = fx.look.edge > 0.2;

  // Per-play variation from the seed: lean, bow direction, twist and vein phase.
  const lean = fx.rand.range(-0.16, 0.16) * (calm ? 0.45 : 1);
  const bowSide = fx.rand.range(0.65, 1);
  const phase = fx.rand.range(0, 6.28);
  const twist = fx.rand.range(-0.3, 0.3) * (calm ? 0.4 : 1);

  const close = (u: number) => smooth((u * dur - 0.2) / 1.35);
  const leafEnd = (u: number) => 1 - smooth((u - 0.86) / 0.1);
  const intro = (u: number) => 0.72 + 0.28 * ease.outBack(clamp01(u / 0.07));
  const H0 = length * k;
  const BUD = 0.44 * budSize * k;
  const half = (u: number) => (H0 + (BUD - H0) * close(u)) * leafEnd(u) * intro(u);
  const budW = 0.62 - 0.22 * clamp01((curl - 0.3) / 0.7);

  // Short stem behind the leaf; it stays when the bud forms.
  const stemEnv = (u: number) => smooth(u / 0.05) * (1 - smooth((u - 0.82) / 0.08));
  const stemAlpha = (u: number) => 1 - smooth((u - 0.88) / 0.04);
  fx.ribbon({
    name: 'bud', dur, head: 1, segments: 5,
    path: (s, u): Vec2 => {
      const b = BUD * stemEnv(u);
      return [0.05 * b * s, (-1.75 + 0.88 * s) * b];
    },
    width: (u) => 0.16 * BUD * stemEnv(u),
    taper: (s) => 0.68 + 0.32 * s,
    color: ['secondary', 'primary'],
    alpha: stemAlpha,
  });

  // The leaf itself: rolls its margins and shrinks into the teardrop bud.
  fx.shape(leafBud, {
    name: 'leaf', dur,
    pos: [0, 0],
    rot: (u) => lean + twist * close(u) + (calm ? 0 : sway * Math.sin(TAU * 1.05 * u + phase) * (1 - close(u))),
    size: (u) => half(u),
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0.14,
    p: {
      breadth,
      open: (u) => 1 - close(u),
      bow: (u) => bowSide * bow * (1 - 0.3 * close(u)),
      veins: Math.round(veins),
      budW,
      phase,
      roll: curl,
    },
  });

  // Sepals wrap the closing bud.
  const budAt = dur * 0.54;
  const budDur = dur * 0.46;
  const budEnv = (u: number) => smooth(u / 0.16) * (1 - smooth((u - 0.62) / 0.18));
  const budAlpha = (u: number) => 1 - smooth((u - 0.78) / 0.06);
  const B = (u: number) => BUD * budEnv(u);
  fx.ribbon({
    name: 'bud', at: budAt, dur: budDur, head: 1, segments: 8,
    path: (s, u): Vec2 => {
      const b = B(u);
      return [0.02 * b * arch(s), b * (-0.92 + 1.88 * s)];
    },
    width: (u) => 0.92 * B(u),
    taper: (s) => Math.pow(arch(s), 0.72) * (1.28 - 0.72 * s),
    color: ['secondary', 'primary', 'primary', 'secondary'], glow: 0.18,
    alpha: budAlpha,
  });
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'bud', at: budAt, dur: budDur, head: 1, segments: 12,
      path: (s, u): Vec2 => {
        const b = B(u);
        return [side * b * (0.24 * arch(s) + 0.08 * s), b * (-0.9 + 1.18 * s)];
      },
      width: (u) => 0.32 * B(u), taper: (s) => Math.pow(arch(s), 0.7),
      color: ['primary', 'secondary'],
      alpha: budAlpha,
    });
  }
  fx.ribbon({
    name: 'bud', at: budAt, dur: budDur, head: 1, segments: 12,
    path: (s, u): Vec2 => {
      const b = B(u);
      return [b * (-0.1 + 0.16 * s + 0.1 * arch(s)), b * (-0.86 + 1.34 * s)];
    },
    width: (u) => 0.32 * B(u), taper: (s) => Math.pow(arch(s), 0.75),
    color: ['secondary', 'primary', 'core'],
    alpha: budAlpha,
  });
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'bud', at: budAt, dur: budDur, head: 1, segments: 10,
      path: (s, u): Vec2 => {
        const b = B(u);
        return [side * b * (0.4 * s + 0.04 * arch(s)), b * (-0.88 + 0.86 * s - 0.08 * arch(s))];
      },
      width: (u) => 0.26 * B(u), taper: (s) => Math.pow(arch(s), 0.72),
      color: ['primary', 'secondary', 'accent'],
      alpha: budAlpha,
    });
  }
  fx.ribbon({
    name: 'bud', at: budAt, dur: budDur, head: 1, segments: 8,
    path: (s, u): Vec2 => {
      const b = B(u);
      return [b * (-0.04 + 0.08 * s), b * (-0.6 + 1.44 * s)];
    },
    width: (u) => 0.06 * B(u), taper: (s) => arch(s),
    color: ['accent', 'core', 'accent'], glow: 0.45,
    alpha: budAlpha,
  });

  // Thin ring that contracts with the leaf, then a small ring popping out as the bud closes.
  // Its size carries both the fade-in and the contraction so it vanishes cleanly in every theme.
  const ringIn = (u: number) => smooth((u - 0.015) / 0.075) * (1 - smooth((u - 0.68) / 0.1));
  fx.shape(sealRing, {
    name: 'seal', dur,
    size: (u) => 1.25 * H0 * (1 - 0.76 * close(u)) * ringIn(u),
    color: 'accent', color2: 'core', color3: 'primary',
    glow: 0.42,
    p: {
      radius: 1,
      width: 0.06,
      bloom: 0.18,
    },
  });
  fx.shape(sealRing, {
    name: 'seal', at: dur * 0.66, dur: dur * 0.16,
    size: (u) => 0.85 * budSize * k * arch(u),
    color: 'core', color2: 'accent', color3: 'primary',
    glow: 0.4,
    p: {
      radius: (u) => 0.5 + 0.42 * ease.outCubic(u),
      width: 0.1,
      bloom: 0.2,
    },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'seal', at: dur * 0.62, dur: dur * 0.3,
      size: (u) => 0.95 * budSize * k * (0.72 + 0.28 * arch(u)),
      color: 'accent', color2: 'core',
      alpha: (u) => 0.32 * Math.sin(Math.PI * u) ** 1.4,
      glow: 0.6, p: { radius: 0.72 },
    });
  }

  // Leaf flecks shed as the leaf rolls in.
  fx.sprites({
    name: 'flecks', sprite: 'shard', at: dur * 0.34, emit: dur * 0.2,
    count: Math.round(flecks * fx.intensity), life: [0.38, 0.74],
    from: { shape: 'disc', r: 0.5 * H0 },
    speed: [0.65 * k, 1.75 * k], gravity: 2.2, drag: 1.8,
    spin: [-7, 7], size: [0.045 * k, 0.08 * k], aspect: [1.15, 1.9],
    sizeOver: (u) => 1 - smooth((u - 0.35) / 0.65),
    color: ['accent', 'primary', 'secondary'], glow: 0.4,
  });

  // Motes lifting from the closed bud.
  fx.sprites({
    name: 'sparkles', sprite: 'mote', at: dur * 0.6, emit: dur * 0.11,
    count: Math.round(sparkles * fx.intensity), life: [0.36, 0.58],
    from: { shape: 'disc', r: 0.3 * BUD },
    dir: Math.PI / 2, spread: 1.7, speed: [0.45 * k, 1.15 * k],
    gravity: -0.9 * k, drag: 1.3,
    wobble: calm ? undefined : { amp: 0.08, freq: 2.4 },
    size: [0.04 * k, 0.07 * k], sizeOver: (u) => 1 - u * u,
    color: ['core', 'accent', 'primary'], glow: 0.85,
  });

  fx.sound('whoosh', { at: dur * 0.12, pitch: 1.5, volume: 0.14 });
  fx.sound('pop', { at: dur * 0.63, pitch: 1.35, volume: 0.2 });
  fx.sound('sparkle', { at: dur * 0.66, pitch: 1.45, volume: 0.12 });
}

export default defineEffect<Params>({
  id: 'nature.leaf-to-bud',
  title: 'Leaf shrinking into bud',
  category: 'nature',
  use: 'Play where a leaf curls up and shrinks into a closed bud, for a nature transformation, stealth shift or plant-themed pickup.',
  find: {
    en: ['leaf shrinking into bud', 'leaf curling into a bud', 'leaf folding into closed bud', 'plant shrinking to bud', 'leaf rolls shut'],
    zh: ['叶子缩小成花苞', '叶片蜷缩成花蕾', '叶子收拢成芽', '树叶卷成花苞'],
  },
  events: ['spawn', 'spell.cast', 'pickup.health'],
  timing: 'once', duration: 2.4,
  extent: 1.45, extentMax: 1.9,
  kind: 'peel', objects: ['leaf', 'bud'],
  elemental: true,
  params: {
    length: { default: 1.05, min: 0.82, max: 1.32, about: 'Half-height of the open leaf in units.' },
    breadth: { default: 0.62, min: 0.44, max: 0.82, about: 'Half-width of the open leaf relative to its length.' },
    curl: { default: 0.75, min: 0.3, max: 1, about: 'How tightly the leaf edges roll in; higher makes a narrower closed bud.' },
    bow: { default: 0.16, min: 0.04, max: 0.3, about: 'Sideways bow of the leaf blade in quad units.' },
    budSize: { default: 1, min: 0.68, max: 1.24, about: 'Size of the closed bud the leaf shrinks into.' },
    veins: { default: 5, min: 2, max: 8, about: 'Number of side vein pairs across the leaf blade.' },
    flecks: { default: 12, min: 4, max: 26, about: 'Leaf flecks shed as the leaf rolls in.' },
    sparkles: { default: 8, min: 3, max: 18, about: 'Motes lifting from the closed bud.' },
    sway: { default: 0.1, min: 0, max: 0.24, about: 'Sway of the open leaf in radians; 0 for none.' },
  },
  variants: {
    rose: {
      about: 'A plump rosy bud closes quickly from a full leaf with a spray of pink motes.',
      colors: ['#ff5f8f', '#7a1f4c', '#ffc2d6'],
      speed: 1.08,
      params: { budSize: 1.22, curl: 1, length: 1.1, flecks: 16, sparkles: 12 },
    },
    autumn: {
      about: 'A copper leaf curls quickly into a tight dry bud shedding many flecks.',
      colors: ['#ff9a3d', '#7a2a1e', '#ffd27a'],
      speed: 1.2,
      params: { curl: 0.95, breadth: 0.72, flecks: 24, sparkles: 5, sway: 0.16 },
    },
    tiny: {
      about: 'A miniature leaf shrinks quickly into a tiny bud for small pickups.',
      scale: 0.68, speed: 1.25,
      params: { length: 0.82, budSize: 0.72, flecks: 6, sparkles: 4, bow: 0.08 },
    },
    calm: {
      about: 'A slow steady leaf folds into a relaxed bud with soft drifting motes.',
      speed: 0.78,
      params: { sway: 0, bow: 0.08, sparkles: 14, flecks: 8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
