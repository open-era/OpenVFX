import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { petalGlobe, petalRosette } from '../../shapes/petal-globe.ts';

type Param = 'petals' | 'radius' | 'reach' | 'breadth' | 'opening' | 'twist' | 'shell' | 'glints';

const DURATION = 2.6;
const AVATAR = 0.78; // sphere radius inside petal-globe's uv
const PETAL_UV = 0.9; // full petal reach inside petal-rosette's uv
const OPEN_TIME = 0.4;
const GROW_START = 0.12;
const CLOSE_START = 1.9;
const CLOSE_END = 2.5;
const TAU = 6.283185307179586;

const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);

function make(fx: Fx<Param>, calm: boolean): void {
  const { petals, radius, reach, breadth, opening, twist, shell, glints } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.round(petals);
  const R = radius * k;
  const startAngle = fx.rand.next() * TAU;
  const facet = fx.rand.next() * TAU;
  const seedA = fx.rand.next();
  const seedB = fx.rand.next();
  const soft = fx.look.edge > 0.2;

  const openAt = (t: number): number => ease.outCubic(clamp(t / OPEN_TIME, 0, 1));
  const closeAt = (t: number): number => 1 - ease.in(clamp((t - CLOSE_START) / (CLOSE_END - CLOSE_START), 0, 1));
  const growAt = (t: number): number => {
    if (t < GROW_START) return 0;
    if (t < GROW_START + opening) return (t - GROW_START) / opening;
    if (t < CLOSE_START) return 1;
    return 1 - ease.in(clamp((t - CLOSE_START) / (CLOSE_END - CLOSE_START), 0, 1));
  };
  const spinAt = (t: number): number => {
    const p = calm ? 1 : ease.outCubic(clamp(growAt(t), 0, 1));
    return twist * p;
  };
  const heartAt = (u: number): number => {
    const t = u * DURATION;
    const open = 0.2 + 0.8 * openAt(t);
    const swell = 0.58 + 0.42 * clamp(growAt(t), 0, 1);
    return open * swell * closeAt(t);
  };

  // ---- 1. The frosted ice sphere: opens first, holds while the petals grow inside it, then collapses shut.
  const quad = R / AVATAR;
  fx.shape(petalGlobe, {
    name: 'sphere', dur: DURATION, size: (u) => quad * (0.14 + 0.86 * openAt(u * DURATION)) * closeAt(u * DURATION),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.42,
    alpha: keys([0, 0], [0.05, 1], [0.86, 1], [0.985, 0]),
    p: {
      shell,
      facet,
      gleam: (u) => (calm ? 0.22 : -0.95 + 1.9 * ease.inOut(clamp((u * DURATION) / CLOSE_START, 0, 1))),
    },
  });

  // ---- 2. Outer and inner petal rosettes growing from the middle of the sphere.
  const petalQuad = (R * reach) / PETAL_UV;
  const innerQuad = petalQuad * 0.62;
  const innerCount = Math.max(3, n - 2);
  const outerGrow = (u: number): number => growAt(u * DURATION);
  const alphaCurve = keys([0, 0], [0.04, 1], [0.94, 1], [0.985, 0]);

  fx.shape(petalRosette, {
    name: 'petals', dur: DURATION, size: petalQuad,
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.5,
    alpha: alphaCurve,
    p: {
      petals: n,
      breadth,
      grow: outerGrow,
      turn: (u) => startAngle - 0.32 * spinAt(u * DURATION),
      seed: seedA,
    },
  });
  fx.shape(petalRosette, {
    name: 'petals', dur: DURATION, size: innerQuad,
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0.55,
    alpha: alphaCurve,
    p: {
      petals: innerCount,
      breadth: Math.min(0.9, breadth * 0.9),
      grow: outerGrow,
      turn: (u) => startAngle + Math.PI / n + 0.62 * spinAt(u * DURATION),
      seed: seedB,
    },
  });

  // ---- 3. The glowing heart at the centre of the petals.
  if (soft) {
    fx.shape(glow, {
      name: 'heart', dur: DURATION, size: (u) => R * 0.78 * heartAt(u),
      color: 'accent', color2: 'core', glow: 0.85,
      alpha: keys([0, 0], [0.12, 1], [0.88, 1], [0.975, 0]),
      p: { radius: 0.95, power: 2.1 },
    });
  } else {
    fx.shape(disc, {
      name: 'heart', dur: DURATION, size: (u) => R * 0.34 * heartAt(u),
      color: 'accent', color2: 'core', glow: 0.45,
      alpha: keys([0, 0], [0.12, 1], [0.88, 1], [0.975, 0]),
      p: { radius: 0.86, hole: -0.12 },
    });
  }

  // ---- 4. Small ice sparkles drifting inside the sphere.
  const glintCount = Math.max(1, Math.round(glints * fx.intensity));
  const orbit: [number, number] = [0.45, 0.95];
  const sizes: [number, number] = [R * 0.075, R * 0.145];
  fx.sprites({
    name: 'glints', sprite: 'flare', count: glintCount, at: 0.16, emit: 1.42,
    life: [0.5, 0.85],
    from: { shape: 'disc', r: R * reach * 0.78 },
    speed: [0, 0],
    orbit: calm ? 0 : orbit,
    size: sizes,
    sizeOver: keys([0, 0], [0.22, 1], [0.6, 0.85], [1, 0]),
    alphaOver: fade(0.16, 0.3),
    color: ['core', 'accent', 'primary'],
    glow: 0.85,
    rot: [0, TAU],
    spin: [0.8, 2.2],
  });

  fx.sound('rise', { volume: 0.65 });
  fx.sound('sparkle', { at: GROW_START + opening * 0.6, volume: 0.5, pitch: 1.12 });
  fx.sound('shimmer', { at: CLOSE_START, volume: 0.4, pitch: 0.86 });
}

export default defineEffect({
  id: 'ice.petals-in-sphere',
  title: 'Ice petals in sphere',
  category: 'ice',
  use: 'Cast at a spell focus or frozen target to form a glassy ice sphere and grow a crystalline petal bloom inside it.',
  find: {
    en: ['ice petals growing inside sphere', 'frozen petal orb', 'crystal blossom ball', 'icy flower globe', 'frost rose sphere'],
    zh: ['冰球中生长的冰花瓣', '冰晶花球', '冰霜花蕾球', '花瓣冰球', '冻结花苞'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 1.45,
  extentMax: 1.9,
  elemental: true,
  kind: 'growth',
  objects: ['sphere'],
  params: {
    petals: { default: 7, min: 5, max: 10, about: 'Number of outer ice petals around the blossom.' },
    radius: { default: 1.1, min: 0.8, max: 1.45, about: 'Radius of the enclosing ice sphere.' },
    reach: { default: 0.78, min: 0.55, max: 0.92, about: 'How far the petals reach inside the sphere, as a share of its radius.' },
    breadth: { default: 0.72, min: 0.45, max: 0.9, about: 'Width of each petal as a share of its sector.' },
    opening: { default: 1, min: 0.55, max: 1.4, about: 'Seconds the petals take to grow and unfurl.' },
    twist: { default: 0.45, min: -0.9, max: 0.9, about: 'Radians the inner petals turn as they open; negative turns them the other way.' },
    shell: { default: 0.3, min: 0.12, max: 0.62, about: 'Thickness of the frosted rim around the sphere.' },
    glints: { default: 18, min: 4, max: 30, about: 'Number of ice sparkles drifting inside the sphere.' },
  },
  variants: {
    deepFreeze: {
      about: 'A large, slow, thick-shelled orb with fewer broad petals for a heavy freeze.',
      colors: ['#63d4ff', '#1c48c8', '#e6fbff'],
      scale: 1.08, speed: 0.8,
      params: { petals: 6, radius: 1.32, reach: 0.84, breadth: 0.84, opening: 1.3, shell: 0.56, glints: 8 },
    },
    pinkBud: {
      about: 'A small, quick pink blossom with many slender petals for a light spring cast.',
      colors: ['#ff8fd2', '#8e47ff', '#fff3b0'],
      scale: 0.66, speed: 1.35,
      params: { petals: 10, radius: 0.88, reach: 0.86, breadth: 0.52, opening: 0.56, twist: -0.42, shell: 0.16, glints: 22 },
    },
    hoarfrost: {
      about: 'A wide, fast-opening ten-petal bloom with a thin icy shell and dense sparkles.',
      colors: ['#a5ffee', '#2f86ff', '#ffffff'],
      scale: 1, speed: 1.05,
      params: { petals: 10, radius: 1.42, reach: 0.9, breadth: 0.9, opening: 0.72, twist: -0.85, shell: 0.13, glints: 30 },
    },
    sunGlass: {
      about: 'A warm amber glass bloom with broad petals for a gilded, sunlit cast.',
      colors: ['#ffb347', '#ff5d3a', '#fff2b8'],
      scale: 0.94, speed: 1.1,
      params: { petals: 8, radius: 1.2, reach: 0.8, breadth: 0.88, opening: 0.85, twist: 0.7, shell: 0.36, glints: 18 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
