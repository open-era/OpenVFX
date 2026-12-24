import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { frostBloom, huddleButterfly } from '../../shapes/butterfly-huddle.ts';

type Param = 'count' | 'size' | 'huddle' | 'hover' | 'shiver' | 'mist' | 'breath' | 'glints' | 'frost';

/** One loop of the huddle. 3 s is a whole number of drawings at 15 fps (toon, 45) and at 12 fps (pixel, 36). */
const PERIOD = 3;
const RELEASE = 0.8;
/** Golden angle, spreads the butterflies evenly over a ball in space. */
const GOLDEN = 2.399963229728653;

/**
 * The butterflies are a three-dimensional cluster: each one hovers at its own right, height and depth position
 * around the huddle, swaying and shivering in place over the loop. The chilly air around them is a spatial field
 * of cold puffs, rising breath plumes and drifting ice motes, and a flat patch of frost lies on the floor below.
 * `calm` is the reduced-motion version: the huddle stays gathered with only a small slow sway and a light wing
 * quiver.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const { count, size, huddle, hover, shiver, mist, breath, glints, frost } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const R = huddle * k;
  const sz = size * k;
  const cy = hover * k;
  const n = Math.max(3, Math.round(count * Math.pow(fx.intensity, 0.3)));
  const sh = calm ? 0.35 : Math.min(1.8, shiver);
  const start = fx.rand.angle();

  // ---- the huddle: butterflies at distinct positions through the depth of the cluster, wings folded and shivering
  for (let i = 0; i < n; i += 1) {
    const v = n === 1 ? 0 : ((i + 0.5) / n) * 2 - 1;
    const phi = start + i * GOLDEN + fx.rand.range(-0.22, 0.22);
    const rho = R * Math.sqrt(Math.max(0.14, 1 - 0.5 * v * v)) * fx.rand.range(0.62, 1);
    const bx = Math.cos(phi) * rho * 0.95;
    const bz = Math.sin(phi) * rho;
    const by = cy + v * R * 0.42 + fx.rand.range(-0.07, 0.07) * R;
    const bsize = sz * fx.rand.range(0.82, 1.12);
    const openBase = fx.rand.range(0.62, 0.9);
    const beats = Math.max(4, Math.round((11 + 6 * sh) * fx.rand.range(0.9, 1.12)));
    const p1 = fx.rand.range(0, TAU);
    const p2 = fx.rand.range(0, TAU);
    const p3 = fx.rand.range(0, TAU);
    const rotBase = fx.rand.range(-0.46, 0.46);
    const dirA = fx.rand.range(0, TAU);
    const swayA = R * fx.rand.range(0.07, 0.12);
    const bobA = k * fx.rand.range(0.03, 0.07);
    const shakeA = 0.016 * k * sh;
    const openAmp = 0.16 * sh;
    const minY = bsize * 0.95;
    const tone = i % 3;
    fx.shape(huddleButterfly, {
      name: 'butterflies',
      size: (u) => bsize * (0.95 + 0.05 * Math.sin(TAU * beats * u + p3)),
      rot: (u) => rotBase + 0.05 * sh * Math.sin(TAU * beats * u + p2) + 0.07 * Math.sin(TAU * u + p1),
      pos: (u): Vec3 => {
        const w = TAU * u;
        const quick = Math.sin(w * beats + p2);
        return [
          bx + Math.cos(w + dirA) * swayA + shakeA * quick,
          Math.max(minY, by + Math.sin(w * 2 + p1 + dirA) * bobA + shakeA * 0.7 * quick),
          bz + Math.sin(w + dirA) * swayA + shakeA * Math.cos(w * beats + p2 + 1.1),
        ];
      },
      p: {
        open: (u) => Math.max(0.42, Math.min(1, openBase + openAmp * Math.sin(TAU * beats * u + p2))),
      },
      color: tone === 2 ? 'accent' : 'primary',
      color2: 'secondary',
      color3: tone === 2 ? 'primary' : 'accent',
      close: {
        size: keys([0, 1], [0.34, 1], [0.78, 0]),
        p: { open: keys([0, 1], [0.55, 0.35], [0.78, 0]) },
      },
    });
  }

  // ---- cold mist hanging around the huddle as a spatial cloud of soft puffs
  fx.field({
    name: 'coldMist', sprite: 'puff',
    rate: 22 * mist * fx.intensity,
    life: [1, 1.5],
    from3d: { shape: 'box', w: 2.3 * R, h: 1 * R, d: 2.3 * R, at: [0, cy, 0] },
    speed: [0.04, 0.16], drag: 0.5, gravity: -0.015, dragZ: 0.5, gravityZ: 0.015,
    flow: { strength: 0.08, z: 0.14, scale: 0.65, scroll: 1.2 },
    size: [0.26 * k, 0.48 * k],
    sizeOver: keys([0, 0.55], [0.25, 1], [1, 0.72]),
    alphaOver: keys([0, 0], [0.22, 0.7], [0.7, 0.56], [1, 0]),
    color: ['accent', 'primary', 'secondary'],
    glow: 0.22,
    close: { size: keys([0, 1], [0.35, 0]) },
  });

  // ---- cold breath rising from the middle of the huddle in slow plumes
  fx.field({
    name: 'breath', sprite: 'puff',
    rate: 10 * breath * fx.intensity,
    life: [1.2, 1.5],
    from3d: { shape: 'sphere', r: 0.16 * R + 0.04 * k, at: [0, cy + 0.06 * k, 0] },
    dir: Math.PI / 2, spread: 0.7, tilt: 0.3,
    speed: [0.16, 0.4], drag: 0.55, gravity: -0.3, dragZ: 0.55,
    size: [0.2 * k, 0.36 * k],
    sizeOver: keys([0, 0.42], [0.2, 1], [1, 1.6]),
    alphaOver: keys([0, 0], [0.22, 0.78], [0.65, 0.5], [1, 0]),
    color: ['primary', 'accent', 'core'],
    glow: 0.25,
    close: { size: keys([0, 1], [0.35, 0]) },
  });

  // ---- tiny ice motes drifting through the cold air in three dimensions
  fx.field({
    name: 'glints', sprite: 'mote',
    rate: glints * fx.intensity / 1.25,
    life: [0.75, 1.5],
    from3d: { shape: 'box', w: 2.2 * R + 0.4 * k, h: 0.95 * k, d: 2.2 * R + 0.4 * k, at: [0, cy, 0] },
    speed: [0.02, 0.12], drag: 0.6, gravity: -0.04, dragZ: 0.6, gravityZ: 0.02,
    flow: { strength: 0.1, z: 0.16, scale: 0.55, scroll: 0.7 },
    size: [0.032 * k, 0.068 * k],
    sizeOver: keys([0, 0], [0.16, 1], [0.7, 0.7], [1, 0]),
    alphaOver: keys([0, 0], [0.15, 1], [0.72, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 0.9,
    close: { size: keys([0, 1], [0.35, 0]) },
  });

  // ---- the frost bloom lying flat on the floor under the huddle
  const frostR = frost * k;
  fx.shape(frostBloom, {
    name: 'frost', space: 'ground',
    pos: [0, 0],
    size: frostR,
    color: 'accent', color2: 'secondary', color3: 'primary',
    glow: 0.12,
    close: { size: keys([0, 1], [0.4, 1], [0.8, 0]) },
  });

  fx.sound('wind', { loop: true, volume: 0.26, pitch: 1.35 });
}

export default defineEffect({
  id: 'nature.butterfly-huddle',
  title: 'Butterflies huddling in chilly air',
  category: 'nature',
  use: 'Play in a cold garden, frosty meadow or chill clearing where butterflies cluster together for warmth, shivering in the cold air while frost, breath mist and ice motes gather around them.',
  find: {
    en: ['butterflies huddle in chilly air', 'huddling butterflies', 'shivering butterflies in cold', 'butterflies keeping warm', 'frosty air butterfly cluster', 'cold morning butterflies'],
    zh: ['蝴蝶在冷空气中抱团', '寒风中挤在一起的蝴蝶', '蝴蝶取暖', '寒冷清晨的蝴蝶群', '冷空气里的蝴蝶'],
  },
  events: ['ambient.fireflies', 'weather.fog'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  center: [0, 0.8],
  extent: 1.8,
  extentMax: 2.8,
  elemental: true,
  kind: 'flock',
  objects: ['butterflies'],
  params: {
    count: { default: 7, min: 5, max: 11, about: 'How many butterflies pack into the huddle.' },
    size: { default: 0.38, min: 0.26, max: 0.46, about: 'Size of each butterfly with its wings folded.' },
    huddle: { default: 0.66, min: 0.4, max: 1, about: 'Radius of the cluster the butterflies huddle in, in units.' },
    hover: { default: 0.82, min: 0.68, max: 1, about: 'Height of the huddle above the frost patch on the floor.' },
    shiver: { default: 1, min: 0.4, max: 2.2, about: 'How briskly the butterflies beat and tremble their folded wings.' },
    mist: { default: 0.9, min: 0.4, max: 1.6, about: 'Density of the cold mist drifting around the huddle.' },
    breath: { default: 0.9, min: 0.4, max: 1.6, about: 'Amount of cold breath rising from the middle of the huddle.' },
    glints: { default: 32, min: 10, max: 52, about: 'Number of tiny ice motes glinting in the cold air.' },
    frost: { default: 0.85, min: 0.5, max: 1.25, about: 'Radius of the frost bloom lying on the ground beneath them.' },
  },
  variants: {
    midnightFrost: {
      about: 'A tight, low huddle of a few large midnight-blue butterflies wrapped in thick cold mist over a wide frost bloom.',
      colors: ['#8fb8ff', '#27356e', '#d8f2ff'],
      params: { count: 5, size: 0.44, huddle: 0.42, hover: 0.68, mist: 1.55, frost: 1.22, glints: 16, breath: 1.2 },
      speed: 0.85,
    },
    warmingSun: {
      about: 'A looser, sunlit amber huddle with thin mist and many drifting ice motes as the air begins to warm.',
      colors: ['#ffb347', '#b04a1e', '#fff0b8'],
      params: { count: 11, size: 0.42, huddle: 0.94, hover: 0.94, shiver: 1.7, mist: 0.55, breath: 0.6, glints: 46, frost: 0.62 },
      speed: 1.1,
    },
    blizzardHuddle: {
      about: 'Small butterflies packed into a dense shivering ball while breath plumes and a blizzard of ice motes swirl through the cold.',
      colors: ['#dff6ff', '#5b86c9', '#a8e8ff'],
      params: { count: 9, size: 0.29, huddle: 0.48, hover: 0.74, shiver: 2.1, mist: 1.5, breath: 1.55, glints: 50, frost: 1.05 },
      speed: 1.15,
    },
    frozenQuiet: {
      about: 'A calm, almost still huddle barely quivering inside broad frost and sparse pale mist.',
      colors: ['#9fe6ff', '#2f6b96', '#e9fbff'],
      params: { count: 7, size: 0.38, huddle: 0.7, hover: 0.72, shiver: 0.45, mist: 0.5, breath: 0.45, glints: 12, frost: 1.25 },
      speed: 0.7,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
