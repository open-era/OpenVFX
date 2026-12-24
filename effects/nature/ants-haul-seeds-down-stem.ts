import { clamp01, defineEffect, ease, fade, TAU } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { seedHaulAnt } from '../../shapes/seed-haul-ant.ts';

const DURATION = 3.2;
// First ant enters the top of the stem, and the last one enters this many seconds after it.
const FIRST_START = 0.14;
const LAST_START = 1.2;
const DESCENT = 1.46;
const ANT_EXIT = 0.18;
// The stalk stands for most of the play, then draws back into the ground over this window.
const STEM_OUT_START = 2.86;
const STEM_OUT_END = 3.08;

// Leaf outline in local units: base at the origin, tip at +x, cut thin from a flat leaf.
const LEAF = {
  kind: 'extrude',
  outline: [[0, 0], [0.14, 0.12], [0.36, 0.19], [0.62, 0.14], [0.86, 0.06], [1, 0], [0.84, -0.09], [0.58, -0.16], [0.32, -0.15], [0.13, -0.09]],
  depth: 0.05,
  bevel: 0.012,
} as const;
const LEAF_LEFT = {
  kind: 'extrude',
  outline: [[0, 0], [-0.14, 0.12], [-0.36, 0.19], [-0.62, 0.14], [-0.86, 0.06], [-1, 0], [-0.84, -0.09], [-0.58, -0.16], [-0.32, -0.15], [-0.13, -0.09]],
  depth: 0.05,
  bevel: 0.012,
} as const;

export default defineEffect({
  id: 'nature.ants-haul-seeds-down-stem',
  title: 'Ants hauling seeds down a stem',
  category: 'nature',
  use: 'Play on the ground at a plant stem when a file of ants carries seeds down the stalk to the nest at its foot.',
  find: {
    en: ['ants carrying seeds down stem', 'ants hauling seeds down a stalk', 'ant procession on a plant stem', 'foragers carrying seeds downward', 'seed haul ants'],
    zh: ['蚂蚁搬运种子下茎', '蚂蚁把种子搬下植物茎', '茎上的蚂蚁队伍', '蚂蚁搬运种子', '蚂蚁列队下茎'],
  },
  events: ['spawn'],
  kind: 'flock',
  objects: ['stem', 'leaves'],
  timing: 'once',
  duration: DURATION,
  center: [0, 1.15],
  extent: 1.65,
  extentMax: 1.9,
  params: {
    count: { default: 4, min: 2, max: 7, about: 'How many ants march down the stem in single file.' },
    height: { default: 2.3, min: 1.6, max: 2.9, about: 'Height of the stem in units.' },
    girth: { default: 0.17, min: 0.12, max: 0.23, about: 'Radius of the stem at its middle, in units.' },
    antSize: { default: 0.36, min: 0.26, max: 0.46, about: 'Half-length of each ant including its seed, in units.' },
    turns: { default: 1.05, min: 0.55, max: 1.6, about: 'How many turns the column makes around the stem on its way down.' },
    leaf: { default: 3.0, min: 2.2, max: 3.6, about: 'Length of the leaves relative to the stem girth.' },
    grain: { default: 1.0, min: 0.65, max: 1.15, about: 'Size of the seed each ant carries.' },
    chaff: { default: 14, min: 0, max: 28, about: 'Husk flecks shaken loose along the stem; 0 for none.' },
  },
  variants: {
    scouts: {
      about: 'A quick column of small slender scouts hurries down a thin wobbling stalk in tight coils.',
      speed: 1.18,
      params: { count: 6, height: 2.0, girth: 0.13, antSize: 0.27, turns: 1.5, leaf: 2.5, grain: 0.66, chaff: 8 },
    },
    heavyHarvest: {
      about: 'A short file of big amber ants hauls fat golden seeds down a thick low stem.',
      speed: 0.86,
      colors: ['#9c4a2b', '#3a1d12', '#ffb066', '#ffe6c2'],
      params: { count: 3, height: 1.9, girth: 0.22, antSize: 0.37, turns: 0.75, leaf: 3.4, grain: 1.05, chaff: 24 },
    },
    nightColumn: {
      about: 'Dark violet foragers carry pale seeds down a tall stem by moonlight with only a few flecks falling.',
      speed: 0.8,
      colors: ['#6a5bd6', '#221a4d', '#9ff0ff', '#f2ffff'],
      params: { count: 5, height: 2.8, girth: 0.15, antSize: 0.30, turns: 1.25, leaf: 2.6, grain: 0.95, chaff: 6 },
    },
    bareStalk: {
      about: 'A leafless green stalk where a long column of ants winds steadily down with its seeds.',
      colors: ['#5fae4e', '#23421f', '#e6d27a', '#fff7d6'],
      params: { count: 5, height: 2.6, girth: 0.16, antSize: 0.28, turns: 1.35, leaf: 3.0, grain: 0.85, chaff: 10 },
      parts: { leaves: { off: true } },
    },
  },
  build(fx) {
    const { count, height, girth, antSize, turns, leaf, grain, chaff } = fx.p as Record<
      'count' | 'height' | 'girth' | 'antSize' | 'turns' | 'leaf' | 'grain' | 'chaff', number>;
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const lean = fx.rand.sign() * fx.rand.range(0.08, 0.15);
    const ct = Math.cos(lean);
    const sn = Math.sin(lean);
    const n = Math.round(count);
    const topY = height * 0.94;
    const baseY = height * 0.085;
    const span = LAST_START - FIRST_START;
    const stepGap = n > 1 ? span / (n - 1) : 0;
    const sweep = turns * TAU;
    const grow = (u: number): number => ease.outCubic(clamp01(u * DURATION / 0.3));
    const shrink = (u: number): number => 1 - ease.in(clamp01((u * DURATION - STEM_OUT_START) / (STEM_OUT_END - STEM_OUT_START)));
    const stand = (u: number): number => grow(u) * shrink(u);
    const surface = (y: number): number => girth * (0.82 + 0.18 * (1 - clamp01(y / height))) + 0.045;

    // ---- the stem: a solid lathe with two node rings, standing on the floor over a contact shadow
    const soft = fx.look.edge > 0.2;
    if (soft) {
      fx.shape(glow, {
        name: 'stem', space: 'ground', pos: [0, 0], size: (u) => girth * 2.7 * stand(u), color: 'secondary',
        color2: 'secondary', glow: 0, alpha: 0.42, p: { radius: 1, power: 2.2 },
      });
    } else {
      fx.shape(disc, {
        name: 'stem', space: 'ground', pos: [0, 0], size: (u) => girth * 1.6 * stand(u), color: 'dark',
        color2: 'dark', glow: 0, p: { radius: 0.9, hole: -0.1, bloom: 0 },
      });
    }
    const profile: [number, number][] = [
      [girth * 1.24, 0],
      [girth * 1.06, height * 0.035],
      [girth * 1.0, height * 0.12],
      [girth * 0.94, height * 0.3],
      [girth * 0.99, height * 0.41],
      [girth * 1.04, height * 0.42],
      [girth * 0.99, height * 0.43],
      [girth * 0.9, height * 0.62],
      [girth * 0.96, height * 0.71],
      [girth * 1.0, height * 0.72],
      [girth * 0.95, height * 0.73],
      [girth * 0.86, height * 0.94],
      [girth * 0.78, height],
    ];
    fx.mesh({
      name: 'stem', geometry: { kind: 'lathe', profile, segments: 16 }, pos: [0, 0, 0],
      size: stand, tilt: lean, color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.4, emissive: 0.12, variation: 0, fallback: 'none',
    });

    // ---- two solid leaf blades at the stem's nodes, angled into depth
    const leafSize = girth * leaf;
    fx.mesh({
      name: 'leaves', geometry: LEAF,
      pos: (u) => {
        const s = stand(u);
        const z = height * 0.42 * s;
        return [z * sn + girth * 0.46, 0, z * ct];
      },
      size: (u) => leafSize * stand(u), rot: 0.36,
      tilt: (u) => -0.6 + 0.05 * Math.sin(TAU * u * 1.25 + phase),
      color: 'accent', color2: 'secondary', color3: 'core', rim: 0.5, emissive: 0.18, variation: 0, fallback: 'none',
    });
    fx.mesh({
      name: 'leaves', geometry: LEAF_LEFT,
      pos: (u) => {
        const s = stand(u);
        const z = height * 0.72 * s;
        return [z * sn - girth * 0.46, 0, z * ct];
      },
      size: (u) => leafSize * 0.84 * stand(u), rot: 0.36,
      tilt: (u) => 0.52 + 0.05 * Math.sin(TAU * u * 1.1 + phase + 1.7),
      color: 'accent', color2: 'secondary', color3: 'core', rim: 0.5, emissive: 0.18, variation: 0, fallback: 'none',
    });

    // ---- ants in single file down a helix around the stalk, each with a seed clamped in its jaws
    for (let i = 0; i < n; i++) {
      const start = FIRST_START + i * stepGap + fx.rand.range(-0.022, 0.022);
      const gait = fx.rand.angle();
      const jitter = fx.rand.range(0.92, 1.07);
      const lane = fx.rand.range(-0.014, 0.014);
      const clock = (u: number): number => u * DURATION;
      const place = (clockSeconds: number, s: number): [number, number, number] => {
        const p = clamp01((clockSeconds - start) / DESCENT);
        const a = phase + sweep * p;
        const y = topY + (baseY - topY) * p + 0.014 * Math.sin(TAU * (calm ? 1.4 : 5.2) * clockSeconds + gait);
        const r = surface(y) + lane + 0.01 * Math.sin(TAU * (calm ? 1 : 2.8) * clockSeconds + gait);
        const lx = r * Math.cos(a);
        const ly = r * Math.sin(a);
        return [s * (lx * ct + y * sn), s * (-lx * sn + y * ct), s * ly];
      };
      const dirAt = (u: number): number => {
        const t = clock(u);
        const s = stand(u);
        const a = place(t - 0.012, s);
        const b = place(t + 0.012, s);
        return Math.atan2(-(b[0] - a[0]), b[1] - a[1]);
      };
      const scale = (u: number): number => {
        const t = clock(u);
        const enter = ease.outCubic(clamp01((t - start) / 0.1));
        const leave = 1 - ease.in(clamp01((t - start - DESCENT) / ANT_EXIT));
        return antSize * jitter * enter * leave;
      };
      fx.shape(seedHaulAnt, {
        name: 'ants', facing: 'upright',
        pos: (u) => place(clock(u), stand(u)),
        rot: (u) => dirAt(u) + 0.06 * Math.sin(TAU * (calm ? 1.5 : 5.2) * clock(u) + gait),
        size: scale,
        color: 'accent', color2: 'secondary', color3: 'core', glow: 0.22,
        p: {
          stepPhase: (u) => (calm ? 0.26 : 1) * Math.sin(TAU * (calm ? 2.2 : 8.2) * clock(u) + gait),
          feel: (u) => 0.45 * Math.sin(TAU * 3.1 * clock(u) + gait * 2),
          seed: grain,
        },
      });
    }

    // ---- husk flecks shaken loose from the stalk and drifting down through the air
    fx.field({
      name: 'chaff', sprite: 'mote', count: Math.round(chaff * fx.intensity), at: 0.14, emit: 1.4,
      life: [0.5, 0.85],
      from3d: { shape: 'sphere', at: [0, height * 0.55, 0], r: height * 0.28 },
      speed: [0.05, 0.34], gravity: 1.5, drag: 1.15,
      size: [girth * 0.2, girth * 0.42], sizeOver: (u) => 1 - 0.35 * u,
      alphaOver: fade(0.1, 0.45), color: ['core', 'accent', 'primary'], glow: 0.5,
    });

    fx.sound('step', { at: FIRST_START, volume: 0.16, pitch: 1.5 });
    fx.sound('click', { at: FIRST_START + DESCENT, volume: 0.26, pitch: 1.35 });
  },
});
